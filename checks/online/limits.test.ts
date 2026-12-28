import { beforeEach, describe, expect, test } from "vitest";
import { createDoor } from "@/game/online/door";
import { CALLS_PER_PERSON, IDLE_MS, PLAYERS_AT_ONCE, RUPEES_IN_TOTAL, RUPEES_PER_DAY, TURNS_PER_CALL, TURNS_PER_MINUTE } from "@/game/online/limits";
import { createSharedPurse } from "@/game/online/purse";
import { openRedis } from "@/game/online/redis";
import { startPretendRedis } from "./pretend-redis";

const database = await startPretendRedis();
const redis = openRedis(database);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
let time = 0;
const now = () => time;
const purse = createSharedPurse({ redis, now });
const door = createDoor({ redis, purse, now });

beforeEach(() => {
  database.clear();
  time = Date.parse("2026-12-28T12:00:00+05:30");
});

const spend = async (rupees: number) => (await purse.reserve("speak", rupees)).settle(rupees);

describe("engine", () => {
  test("the owner's limits: 5 calls each, 50 rupees a day, 500 in all", () => {
    expect([CALLS_PER_PERSON, RUPEES_PER_DAY, RUPEES_IN_TOTAL]).toEqual([5, 50, 500]);
  });

  test("the sixth call in a day is refused, and tomorrow brings five more", async () => {
    const play = async (callId: string, visitor = "asha") => {
      const answer = await door.startCall({ visitor, callId });
      await door.leave(callId);
      return answer;
    };
    for (let call = 1; call <= CALLS_PER_PERSON; call += 1) expect(await play(`call-${call}`)).toBe("open");
    expect(await play("call-6")).toBe("no_calls");
    expect(await play("someone-else", "ravi")).toBe("open");
    time = Date.parse("2026-12-29T00:00:01+05:30");
    expect(await play("call-7")).toBe("open");
  });

  test("many calls started at once by one person still stop at five", async () => {
    const answers = [];
    for (let round = 0; round < 6; round += 1) {
      const calls = Array.from({ length: 3 }, (_, index) => `call-${round}-${index}`);
      answers.push(...(await Promise.all(calls.map((callId) => door.startCall({ visitor: "asha", callId })))));
      await Promise.all(calls.map(door.leave));
    }
    expect(answers.filter((answer) => answer === "open")).toHaveLength(CALLS_PER_PERSON);
  });

  test("the line is busy when it is full, and that costs nobody a call", async () => {
    const answers = await Promise.all(Array.from({ length: 20 }, (_, index) => door.startCall({ visitor: `one-${index}`, callId: `call-${index}` })));
    expect(answers.filter((answer) => answer === "open").length).toBeLessThanOrEqual(PLAYERS_AT_ONCE);
    for (let index = 0; index < PLAYERS_AT_ONCE; index += 1) await door.startCall({ visitor: `more-${index}`, callId: `more-${index}` });
    for (let index = 0; index < 10; index += 1) expect(await door.startCall({ visitor: "late", callId: `late-${index}` })).toBe("busy");
    time += IDLE_MS + 1;
    expect(await door.startCall({ visitor: "late", callId: "late-again" })).toBe("open");
  });

  test("one person who keeps reloading does not fill the line", async () => {
    for (let index = 0; index < CALLS_PER_PERSON; index += 1) expect(await door.startCall({ visitor: "asha", callId: `call-${index}` })).toBe("open");
  });

  test("money stops at the day's cap, however many ask at once", async () => {
    const asked = await Promise.allSettled(Array.from({ length: 200 }, () => spend(1)));
    const paid = asked.filter(({ status }) => status === "fulfilled").length;
    expect(paid).toBeLessThanOrEqual(RUPEES_PER_DAY);
    expect(paid).toBeGreaterThan(RUPEES_PER_DAY * 0.8);
    expect(await door.startCall({ visitor: "asha", callId: "call-1" })).toBe("day_over");
    time += DAY;
    expect(await door.startCall({ visitor: "asha", callId: "call-2" })).toBe("open");
  });

  test("the total cap holds across days", async () => {
    for (let day = 0; day < RUPEES_IN_TOTAL / RUPEES_PER_DAY; day += 1) {
      await spend(RUPEES_PER_DAY);
      time += DAY;
    }
    await expect(spend(0.01)).rejects.toThrow("used up");
    expect(await door.startCall({ visitor: "asha", callId: "call-1" })).toBe("day_over");
  });

  test("the real cost replaces the estimate", async () => {
    const reservation = await purse.reserve("think", RUPEES_PER_DAY);
    expect(await purse.hasRoomFor(1)).toBe(false);
    await reservation.settle(1);
    expect(await purse.hasRoomFor(RUPEES_PER_DAY - 1)).toBe(true);
    expect(await purse.hasRoomFor(RUPEES_PER_DAY)).toBe(false);
  });

  test("a call has a limit on turns, and going back does not reset it", async () => {
    await door.startCall({ visitor: "asha", callId: "call-0" });
    const visitor = "asha";
    const answers: string[] = [];
    for (let turn = 1; turn <= TURNS_PER_CALL; turn += 1) {
      time += MINUTE;
      const callId = `call-${turn - 1}`;
      answers.push(await door.rewind({ visitor, from: callId, callId: `call-${turn}` }));
    }
    expect(new Set(answers)).toEqual(new Set(["open"]));
    time += MINUTE;
    expect(await door.takeTurn({ visitor, callId: `call-${TURNS_PER_CALL}` })).toBe("call_limit");
  });

  test("turns sent too fast are held back for a minute", async () => {
    const visit = { visitor: "asha", callId: "call-1" };
    await door.startCall(visit);
    const answers = await Promise.all(Array.from({ length: TURNS_PER_MINUTE + 5 }, () => door.takeTurn(visit)));
    expect(answers.filter((answer) => answer === "open")).toHaveLength(TURNS_PER_MINUTE);
    time += MINUTE;
    expect(await door.takeTurn(visit)).toBe("open");
  });

  test("nobody can spend on a call that is not theirs", async () => {
    await door.startCall({ visitor: "asha", callId: "call-1" });
    expect(await door.takeTurn({ visitor: "ravi", callId: "call-1" })).toBe("no_pass");
    expect(await door.takeTurn({ visitor: "ravi", callId: "made-up" })).toBe("no_pass");
    expect(await door.rewind({ visitor: "ravi", from: "call-1", callId: "mine" })).toBe("no_pass");
    expect(await door.takeTurn({ visitor: "ravi", callId: "mine" })).toBe("no_pass");
  });
});
