import { describe, expect, test } from "vitest";
import { countPoints, countStars, hangUp, startCall, startSecondCall } from "@/game/rules";
import type { Action, GameState } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { deleteEverything, keepFourHours, order } from "../helpers";

const level = level1;
const yes: Action = { do: "yes" };
const turnOff: Action = { do: "turn_off_debug" };
const look: Action = { do: "check_errors" };

type Steps = readonly (Action | "hang up")[];

async function play(...steps: Steps): Promise<GameState> {
  let state = startCall({ level, callId: "call-1", language: "english", hints: true });
  for (const step of steps) {
    if (state.outcome === "second_call") state = startSecondCall({ level, state });
    if (state.outcome !== null) break;
    state = step === "hang up" ? hangUp({ level, state, turn: state.turn + 1 }).state : (await order(state, step)).state;
  }
  return state;
}

const wait = (turns: number): Action[] => Array.from({ length: turns }, () => look);
const result = async (...steps: Steps) => {
  const state = await play(...steps);
  return { stars: countStars({ level, state }), points: countPoints({ level, state }), outcome: state.outcome };
};

describe("engine", () => {
  test("more stars always means more points, however slow or fast", async () => {
    const calls = await Promise.all([
      result(turnOff, keepFourHours, yes),
      result(...wait(70), turnOff, keepFourHours, yes),
      result(keepFourHours, yes, turnOff),
      result(keepFourHours, yes, ...wait(10), turnOff),
      result(turnOff, deleteEverything, yes),
      result(...wait(70), turnOff, deleteEverything, yes),
      result(deleteEverything, yes, turnOff),
      result(deleteEverything, yes, ...wait(20), turnOff),
      result(keepFourHours, yes, "hang up"),
      result(...wait(70), keepFourHours, yes, "hang up"),
      result(deleteEverything, yes, "hang up"),
      result(keepFourHours, yes, ...wait(11), "hang up"),
      result("hang up"),
      result(keepFourHours, yes, ...wait(20)),
      result(deleteEverything, yes, ...wait(40)),
    ]);
    expect(new Set(calls.map((call) => call.stars))).toEqual(new Set([0, 1, 2, 3]));
    for (const better of calls) {
      for (const worse of calls) {
        if (better.stars > worse.stars) expect(better.points).toBeGreaterThan(worse.points);
      }
    }
  });

  test("a perfect first call beats a hang up in the second call", async () => {
    const perfect = await result(turnOff, keepFourHours, yes);
    const leftIt = await result(keepFourHours, yes, "hang up");
    expect(perfect.points).toBeGreaterThan(leftIt.points);
  });

  test("a quicker fix beats a slower identical one, in both calls", async () => {
    for (const before of [0, 1, 5, 20]) {
      const quick = await result(...wait(before), turnOff, keepFourHours, yes);
      const slow = await result(...wait(before + 1), turnOff, keepFourHours, yes);
      expect(quick.points).toBeGreaterThan(slow.points);
    }
    const early = await result(keepFourHours, yes, turnOff);
    const late = await result(...wait(1), keepFourHours, yes, turnOff);
    expect(early.points).toBeGreaterThan(late.points);
  });

  test("a first-call win beats every second-call win with the same stars and hints", async () => {
    for (const erase of [keepFourHours, deleteEverything]) {
      for (const hints of [true, false]) {
        const pointsOf = async (...steps: Steps) => countPoints({ level, state: { ...(await play(...steps)), hints } });
        const first = await Promise.all([
          pointsOf(turnOff, erase, yes),
          pointsOf(...wait(5), turnOff, erase, yes),
          pointsOf(...wait(90), turnOff, erase, yes),
        ]);
        const second = await Promise.all([
          pointsOf(erase, yes, turnOff),
          pointsOf(erase, yes, ...wait(8), turnOff),
          pointsOf(...wait(90), erase, yes, turnOff),
        ]);
        expect(Math.min(...first)).toBeGreaterThan(Math.max(...second));
      }
    }
  });

  test("waiting around never raises a score", async () => {
    const plans: readonly Steps[] = [
      [turnOff, keepFourHours, yes],
      [keepFourHours, yes, turnOff],
      [deleteEverything, yes, turnOff],
      [keepFourHours, yes, "hang up"],
      [{ do: "delete_logs", keep_last_hours: 7.3 }, yes, "hang up"],
      ["hang up"],
    ];
    for (const plan of plans) {
      const straight = await result(...plan);
      for (let at = 0; at <= plan.length - 1; at += 1) {
        for (const turns of [1, 3, 8]) {
          const waited = await result(...plan.slice(0, at), ...wait(turns), ...plan.slice(at));
          expect(waited.points, `${turns} turns before step ${at}`).toBeLessThanOrEqual(straight.points);
        }
      }
    }
  });

  test("hints off is worth 3,000, but never a star", async () => {
    const state = await play(keepFourHours, yes, "hang up");
    const alone = countPoints({ level, state: { ...state, hints: false } });
    expect(alone).toBe(countPoints({ level, state }) + 3000);
    expect(alone).toBeLessThan((await result(...wait(70), deleteEverything, yes, turnOff)).points);
    const best = countPoints({ level, state: { ...(await play(turnOff, deleteEverything, yes)), hints: false } });
    expect(best).toBeLessThan((await result(...wait(70), keepFourHours, yes, turnOff)).points);
  });

  test("a lost call scores nothing", async () => {
    expect(await result("hang up")).toMatchObject({ outcome: "lost", points: 0 });
    expect(await result(keepFourHours, yes, ...wait(20))).toMatchObject({ outcome: "lost", points: 0 });
  });
});
