import { beforeEach, describe, expect, test } from "vitest";
import { createBoard, createCallMarks } from "@/game/online/board";
import { createMemoryRedis } from "@/game/online/memory-redis";
import { readNickname } from "@/game/online/nickname";
import { openRedis } from "@/game/online/redis";
import { daysAlive, pickTonight, playOn, type Streak } from "@/game/online/tonight";
import { countPoints } from "@/game/rules";
import { createMemoryStore } from "@/game/store";
import type { GameState } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { stateWith } from "../helpers";
import { startPretendRedis } from "./pretend-redis";

const database = await startPretendRedis();
const fixed = { debugLogging: false, releaseUndone: false };
const room = { ...level1.disk, logsGb: 4 };
const pointsFor = (state: GameState) => countPoints({ level: level1, state });
const LEVELS = [{ id: "level-1", pointsFor }, { id: "level-2", pointsFor }, { id: "level-3", pointsFor }] as const;
const DAY = 24 * 60 * 60 * 1000;

describe.each([
  ["the online database", () => openRedis(database)],
  ["this machine's memory", createMemoryRedis],
] as const)("engine, on %s", (_, openDatabase) => {
  let time = 0;
  let owners = new Map<string, string>();
  let store = createMemoryStore();
  let open = () => createBoard({ redis: openDatabase(), store, levels: LEVELS, owns: async () => true });
  let board = open();
  let marks = createCallMarks({ redis: openDatabase() });

  beforeEach(() => {
    database.clear();
    time = Date.parse("2026-12-29T12:00:00+05:30");
    owners = new Map();
    store = createMemoryStore();
    const redis = openDatabase();
    const now = () => time;
    open = () => createBoard({ redis, store, levels: LEVELS, now, owns: async ({ visitor, callId }) => owners.get(callId) === visitor });
    board = open();
    marks = createCallMarks({ redis, now });
  });

  async function finish(callId: string, visitor: string, { orders = 100, ...changes }: Partial<GameState> & { readonly orders?: number } = {}) {
    owners.set(callId, visitor);
    await marks.started(callId);
    await store.save(stateWith({ callId, turn: 3, outcome: "won", settings: fixed, disk: room, scoreEvents: [{ kind: "orders_after_call", turn: 3, count: orders }], ...changes }));
    return { callId, visitor };
  }

  const seen = async (visit: { callId: string; visitor: string }) => {
    const result = await board.look(visit);
    if (!result.success) throw new Error(result.error);
    return result.data;
  };

  test("the server works out the score, and shows who is you", async () => {
    const asha = await finish("a", "asha");
    const result = await board.enter({ ...asha, nickname: "  Asha " });
    expect(result).toMatchObject({ success: true, data: { mayEnter: false, level: { top: [{ place: 1, nickname: "Asha", points: 68_000, isYou: true }], you: null } } });
    const ravi = await seen(await finish("b", "ravi"));
    expect(ravi).toMatchObject({ mayEnter: true, beat: null, level: { top: [{ nickname: "Asha", isYou: false }], you: null } });
    expect(JSON.stringify(ravi)).not.toContain("asha");
  });

  test.each([
    ["unfinished", { outcome: null }],
    ["unfinished", { outcome: "second_call" }],
    ["rewound", { rewoundFrom: { callId: "old", turn: 2 } }],
    ["no_points", { outcome: "lost", disk: level1.disk }],
  ] as const)("a call that is %s is refused: %o", async (error, changes) => {
    expect(await board.enter({ ...(await finish("a", "asha", changes)), nickname: "Asha" })).toEqual({ success: false, error });
  });

  test("another visitor's call, an unknown call and a free typed call are refused", async () => {
    const asha = await finish("a", "asha");
    expect(await board.enter({ ...asha, visitor: "ravi", nickname: "Ravi" })).toEqual({ success: false, error: "not_yours" });
    expect(await board.look({ ...asha, visitor: "ravi" })).toEqual({ success: false, error: "not_yours" });
    expect(await board.enter({ callId: "nothing", visitor: "ravi", nickname: "Ravi" })).toEqual({ success: false, error: "not_yours" });
    await marks.playedFree("a");
    expect(await board.enter({ ...asha, nickname: "Asha" })).toEqual({ success: false, error: "free" });
    expect((await seen(asha)).level.top).toEqual([]);
  });

  test("the same call sent many times at once goes on the board once", async () => {
    const asha = await finish("a", "asha");
    const results = await Promise.all(Array.from({ length: 10 }, (_, index) => board.enter({ ...asha, nickname: `Asha ${index}` })));
    expect(results.filter(({ success }) => success)).toHaveLength(1);
    expect(results.filter((result) => !result.success && result.error === "repeat")).toHaveLength(9);
  });

  test("many calls entered at once keep the best one, and a worse one later changes nothing", async () => {
    const calls = await Promise.all(Array.from({ length: 20 }, (_, index) => finish(`a-${index}`, "asha", { orders: ((index * 7) % 20) + 1 })));
    await Promise.all(calls.map((call) => board.enter({ ...call, nickname: "Asha" })));
    const best = [{ place: 1, nickname: "Asha", points: 67_200, isYou: true }];
    expect((await seen(calls[0]!)).level.top).toEqual(best);
    const worse = await finish("late", "asha", { orders: 1 });
    await board.enter({ ...worse, nickname: "Asha" });
    expect((await seen(worse)).level.top).toEqual(best);
  });

  test("ten are shown, equal scores share a place, and a player further down still sees their own", async () => {
    for (let player = 1; player <= 12; player += 1) {
      await board.enter({ ...(await finish(`c-${player}`, `player-${player}`, { orders: player === 11 ? 120 : 130 - player })), nickname: `Player ${player}` });
    }
    const { level } = await seen({ callId: "c-12", visitor: "player-12" });
    expect(level.top.map(({ place }) => place)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(level.top[9]?.points).toBe(68_200);
    expect(level.you).toEqual({ place: 12, nickname: "Player 12", points: 68_180, isYou: true });
  });

  test("every level has its own board", async () => {
    await board.enter({ ...(await finish("a", "asha")), nickname: "Asha" });
    const other = await finish("b", "asha", { levelId: "level-2" });
    expect((await seen(other)).level.top).toEqual([]);
  });

  test("a challenge gives back the saved score, and an unknown one nothing", async () => {
    const result = await board.enter({ ...(await finish("a", "asha", { orders: 435 })), nickname: "Asha" });
    const id = result.success ? (result.data.beat ?? "") : "";
    expect(await board.challenge(id)).toEqual({ nickname: "Asha", points: 71_350, levelId: "level-1" });
    expect((await seen({ callId: "a", visitor: "asha" })).beat).toBe(id);
    expect(await board.challenge("nothing")).toBeNull();
    expect(await createBoard({ redis: { run: async () => [JSON.stringify({ nickname: "Asha", points: 1, levelId: "gone" })] }, store, levels: LEVELS, owns: async () => true }).challenge(id)).toBeNull();
  });

  test("tonight's crash has a new board each day, and a call belongs to the day it started", async () => {
    const levelId = (await board.tonight("asha")).levelId;
    time = Date.parse("2026-12-29T23:58:00+05:30");
    const late = await finish("a", "asha", { levelId });
    time += 5 * 60_000;
    expect(await board.enter({ ...late, nickname: "Asha" })).toMatchObject({ success: true, data: { tonight: { top: [{ nickname: "Asha" }] }, streak: 1 } });
    const next = await finish("b", "asha", { levelId: (await board.tonight("asha")).levelId });
    expect(await seen(next)).toMatchObject({ tonight: { top: [] }, streak: 2 });
    const { levelId: nextLevel } = await board.tonight("asha");
    expect(nextLevel).not.toBe(levelId);
    const elsewhere = await finish("c", "asha", { levelId });
    expect((await seen(elsewhere)).tonight).toBeNull();
  });

  test("the streak survives one missed day, and a rewound or free call never adds to it", async () => {
    const play = async (callId: string, changes: Partial<GameState> = {}) => {
      const { levelId } = await board.tonight("asha");
      return (await seen(await finish(callId, "asha", { levelId, ...changes }))).streak;
    };
    expect(await play("rewound", { rewoundFrom: { callId: "old", turn: 1 } })).toBe(0);
    expect(await play("one", { outcome: "lost", disk: level1.disk })).toBe(1);
    expect(await play("again")).toBe(1);
    time += 2 * DAY;
    expect((await board.tonight("asha")).streak).toBe(1);
    expect(await play("two")).toBe(2);
    time += 2 * DAY;
    expect((await board.tonight("asha")).streak).toBe(0);
    expect(await play("three")).toBe(1);
  });
});

describe("engine", () => {
  test("everyone gets the same level in a day, and the days go through all of them", () => {
    const levelIds = ["level-1", "level-2", "level-3"] as const;
    const picks = ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"].map((day) => pickTonight({ day, levelIds }));
    expect(new Set(picks.slice(0, 3)).size).toBe(3);
    expect(picks[3]).toBe(picks[0]);
    expect(pickTonight({ day: "2026-12-29", levelIds: ["level-1"] })).toBe("level-1");
  });

  test("a streak has one free missed day, not two", () => {
    const days = (...played: string[]) => played.reduce<Streak | null>(playOn, null);
    expect(days("2026-12-28", "2026-12-29", "2026-12-31")).toEqual({ day: "2026-12-31", days: 3, usedFreeDay: true });
    expect(days("2026-12-28", "2026-12-30", "2027-01-01")?.days).toBe(1);
    expect(days("2026-12-28", "2026-12-31")?.days).toBe(1);
    expect(days("2026-12-29", "2026-12-28")).toEqual({ day: "2026-12-29", days: 1, usedFreeDay: false });
    expect(daysAlive(days("2026-12-28"), "2026-12-30")).toBe(1);
    expect(daysAlive(days("2026-12-28"), "2026-12-31")).toBe(0);
  });

  test.each(["Asha", "கார்த்திக்", "दिव्या", "Al", "Dikshit", "Pundarika", "Ravi 2", "সেলভম", "1234567890123456"])("%s is a fine nickname", (name) => {
    expect(readNickname(name)).toEqual({ success: true, data: name.normalize("NFC") });
  });

  test.each(["", " ", "A", "  A  ", "12345678901234567", "<b>Asha</b>", "a@b.in", "Asha\nRavi", "ㅤㅤ", "A\u200bsha", "Asha\u202e", "😀😀"])("%o is not a nickname", (name) => {
    expect(readNickname(name)).toEqual({ success: false, error: "bad_name" });
  });

  test.each(["fuck", "F u c k", "FUCK3R", "5hit", "s h i t", "Big Bitch", "புண்டை"])("%s is refused", (name) => {
    expect(readNickname(name)).toEqual({ success: false, error: "rude_name" });
  });
});
