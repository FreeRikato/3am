import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { countPoints } from "@/game/rules";
import type { LevelFacts } from "@/game/shapes";
import type { Store } from "@/game/store";
import { dayIn } from "./limits";
import { readNickname } from "./nickname";
import type { Redis } from "./redis";
import { challengeSchema, type BoardRows, type Challenge, type Row, type Standing, type Tonight } from "./standing";
import { daysAlive, pickTonight, playOn, streakSchema, type Streak } from "./tonight";

const DAY_SECONDS = 24 * 60 * 60;
const TONIGHT_KEPT_SECONDS = 3 * DAY_SECONDS;
const STREAK_KEPT_SECONDS = 4 * DAY_SECONDS;
const CHALLENGE_KEPT_SECONDS = 30 * DAY_SECONDS;
const SHOWN = 10;

const text = z.string().nullable();
const names = z.array(text);
const scoredSchema = z.array(z.union([z.string(), z.number()]));
const points = z.coerce.number();

const freeKey = (callId: string) => `free:${callId}`;
const dayKey = (callId: string) => `day:${callId}`;
const enteredKey = (callId: string) => `entered:${callId}`;
const beatKey = (id: string) => `beat:${id}`;
const streakKey = (visitor: string) => `streak:${visitor}`;
const levelBoard = (levelId: string) => `board:${levelId}`;
const tonightBoard = (day: string, levelId: string) => `board:tonight:${day}:${levelId}`;
const namesOf = (board: string) => `names:${board}`;

type Visit = { readonly visitor: string; readonly callId: string };
type Refusal = "not_yours" | "unfinished" | "rewound" | "free" | "no_points" | "repeat" | "bad_name" | "rude_name";
type Refused = { readonly success: false; readonly error: Refusal };
export type StandingResult = { readonly success: true; readonly data: Standing } | Refused;

export const REFUSALS: Readonly<Record<Refusal, string>> = {
  not_yours: "That call is not yours.",
  unfinished: "Finish the call first.",
  rewound: "You used Rewind, so this score is just for you.",
  free: "A free typed call does not go on the board.",
  no_points: "A lost call has no points to add.",
  repeat: "This call is already on the board.",
  bad_name: "Use 2 to 16 letters or digits.",
  rude_name: "Please pick another nickname.",
};

const refuse = (error: Refusal): Refused => ({ success: false, error });

export function createCallMarks({ redis, now = Date.now }: { readonly redis: Redis; readonly now?: () => number }) {
  return {
    started: async (callId: string) => void (await redis.run(["SET", dayKey(callId), dayIn(now()), "EX", DAY_SECONDS])),
    playedFree: async (callId: string) => void (await redis.run(["SET", freeKey(callId), 1, "EX", DAY_SECONDS])),
  };
}

type BoardOptions = {
  readonly redis: Redis;
  readonly store: Pick<Store, "load">;
  readonly levels: readonly [LevelFacts, ...LevelFacts[]];
  readonly owns: (visit: Visit) => Promise<boolean>;
  readonly now?: () => number;
};

export function createBoard({ redis, store, levels, owns, now = Date.now }: BoardOptions) {
  const [firstLevel, ...otherLevels] = levels;
  const levelIds = [firstLevel.id, ...otherLevels.map(({ id }) => id)] as const;

  async function readCall({ visitor, callId }: Visit) {
    const [isTheirs, state, marks] = await Promise.all([
      owns({ visitor, callId }),
      store.load({ callId }),
      redis.run(["GET", freeKey(callId)], ["GET", dayKey(callId)], ["GET", enteredKey(callId)]),
    ]);
    const level = levels.find(({ id }) => id === state?.levelId);
    if (!isTheirs || !state || !level) return refuse("not_yours");
    if (state.outcome === null || state.outcome === "second_call") return refuse("unfinished");
    const [free, startedOn, beat] = marks;
    const score = countPoints({ level, state });
    const day = text.parse(startedOn);
    const refusal: Refusal | null = state.rewoundFrom ? "rewound" : free ? "free" : score === 0 ? "no_points" : null;
    return {
      success: true as const,
      levelId: level.id,
      score,
      refusal,
      beat: text.parse(beat),
      tonight: day !== null && pickTonight({ day, levelIds }) === level.id ? day : null,
    };
  }

  type Finished = Extract<Awaited<ReturnType<typeof readCall>>, { success: true }>;

  async function readBoard(board: string, visitor: string): Promise<BoardRows> {
    const [first, own] = await redis.run(["ZREVRANGE", board, 0, SHOWN - 1, "WITHSCORES"], ["ZSCORE", board, visitor]);
    const flat = scoredSchema.parse(first);
    const scored = flat.flatMap((member, index) => (index % 2 === 0 ? [{ member: String(member), points: points.parse(flat[index + 1]) }] : []));
    if (scored.length === 0) return { top: [], you: null };
    const ownPoints = own === null ? null : points.parse(own);
    const [found, better] = await redis.run(
      ["HMGET", namesOf(board), visitor, ...scored.map(({ member }) => member)],
      ["ZCOUNT", board, `(${ownPoints ?? 0}`, "+inf"],
    );
    const [ownName, ...topNames] = names.parse(found);
    const top = scored.map((entry, index): Row => ({
      place: scored.findIndex((other) => other.points === entry.points) + 1,
      nickname: topNames[index] ?? "",
      points: entry.points,
      isYou: entry.member === visitor,
    }));
    if (ownPoints === null || top.some(({ isYou }) => isYou)) return { top, you: null };
    return { top, you: { place: points.parse(better) + 1, nickname: ownName ?? "", points: ownPoints, isYou: true } };
  }

  async function readStreak(visitor: string): Promise<Streak | null> {
    const [found] = await redis.run(["GET", streakKey(visitor)]);
    return typeof found === "string" ? streakSchema.parse(JSON.parse(found)) : null;
  }

  async function keepStreak(visitor: string, { refusal, tonight }: Finished): Promise<number> {
    const before = await readStreak(visitor);
    const counts = tonight !== null && (refusal === null || refusal === "no_points");
    const streak = counts ? playOn(before, tonight) : before;
    if (streak && streak !== before) await redis.run(["SET", streakKey(visitor), JSON.stringify(streak), "EX", STREAK_KEPT_SECONDS]);
    return daysAlive(streak, dayIn(now()));
  }

  async function standingOf(visitor: string, call: Finished, beat: string | null): Promise<Standing> {
    const [level, tonight, streak] = await Promise.all([
      readBoard(levelBoard(call.levelId), visitor),
      call.tonight === null ? null : readBoard(tonightBoard(call.tonight, call.levelId), visitor),
      keepStreak(visitor, call),
    ]);
    return { level, tonight, streak, beat, mayEnter: call.refusal === null && beat === null };
  }

  async function save(visitor: string, { levelId, score, tonight }: Finished, { nickname, beat }: { readonly nickname: string; readonly beat: string }) {
    const board = levelBoard(levelId);
    const challenge: Challenge = { nickname, points: score, levelId };
    const nightly = tonight === null ? null : tonightBoard(tonight, levelId);
    await redis.run(
      ["ZADD", board, "GT", score, visitor],
      ["HSET", namesOf(board), visitor, nickname],
      ["SET", beatKey(beat), JSON.stringify(challenge), "EX", CHALLENGE_KEPT_SECONDS],
      ...(nightly === null
        ? []
        : ([
            ["ZADD", nightly, "GT", score, visitor],
            ["HSET", namesOf(nightly), visitor, nickname],
            ["EXPIRE", nightly, TONIGHT_KEPT_SECONDS],
            ["EXPIRE", namesOf(nightly), TONIGHT_KEPT_SECONDS],
          ] as const)),
    );
  }

  return {
    async look(visit: Visit): Promise<StandingResult> {
      const call = await readCall(visit);
      return call.success ? { success: true, data: await standingOf(visit.visitor, call, call.beat) } : call;
    },

    async enter({ visitor, callId, nickname: sent }: Visit & { readonly nickname: string }): Promise<StandingResult> {
      const nickname = readNickname(sent);
      if (!nickname.success) return nickname;
      const call = await readCall({ visitor, callId });
      if (!call.success) return call;
      if (call.refusal) return refuse(call.refusal);
      const beat = randomBytes(9).toString("base64url");
      const [claimed] = await redis.run(["SET", enteredKey(callId), beat, "NX", "EX", DAY_SECONDS]);
      if (claimed !== "OK") return refuse("repeat");
      try {
        await save(visitor, call, { nickname: nickname.data, beat });
      } catch (error: unknown) {
        await redis.run(["DEL", enteredKey(callId)]).catch(() => undefined);
        throw error;
      }
      return { success: true, data: await standingOf(visitor, call, beat) };
    },

    async challenge(id: string): Promise<Challenge | null> {
      const [found] = await redis.run(["GET", beatKey(id)]);
      if (typeof found !== "string") return null;
      const challenge = challengeSchema.parse(JSON.parse(found));
      return levelIds.includes(challenge.levelId) ? challenge : null;
    },

    async tonight(visitor: string): Promise<Tonight> {
      const day = dayIn(now());
      return { levelId: pickTonight({ day, levelIds }), streak: daysAlive(await readStreak(visitor), day) };
    },
  };
}

export type Board = ReturnType<typeof createBoard>;
