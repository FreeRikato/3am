import { describe, expect, test } from "vitest";
import { countPoints, countStars, hangUp, passMinutes, startSecondCall } from "@/game/rules";
import { level1 } from "@/levels/level-1";
import {
  deleteEverything,
  diskPercent,
  keepFourHours,
  kindsOf,
  order,
  orderAndSayYes,
  outcomeOf,
  secondCallAt,
  stateWith,
} from "../helpers";

const level = level1;

describe("engine", () => {
  test("hanging up while nobody can order loses with zero stars", () => {
    const result = hangUp({ level, state: stateWith({ turn: 3 }), turn: 4 });
    expect(outcomeOf(result)).toBe("lost");
    expect(countStars({ level, state: result.state })).toBe(0);
    expect(kindsOf(result.state)).toContain("hung_up_while_down");
  });

  test("the disk filling up in the second call loses with zero stars", async () => {
    const result = await order(secondCallAt(98), { do: "check_disk" });
    expect(outcomeOf(result)).toBe("lost");
    expect(countStars({ level, state: result.state })).toBe(0);
    expect(kindsOf(result.state)).toContain("disk_full_again");
  });

  test("the second call gives about 12 turns", async () => {
    let state = secondCallAt(64);
    let turns = 0;
    while (state.outcome === null) {
      state = (await order(state, { do: "check_errors" })).state;
      turns += 1;
    }
    expect(turns).toBeGreaterThanOrEqual(12);
    expect(turns).toBeLessThanOrEqual(13);
  });

  test("the second call fills faster than the first", () => {
    const grown = (state: ReturnType<typeof stateWith>) =>
      passMinutes({ level, state, minutes: 10 }).disk.logsGb - state.disk.logsGb;
    expect(grown(secondCallAt(64))).toBe(30);
    expect(grown({ ...secondCallAt(64), part: 1 })).toBe(3.75);
  });

  test("the second call starts 47 minutes later at 64 percent, still climbing", async () => {
    const { state } = await orderAndSayYes(stateWith(), keepFourHours);
    const second = startSecondCall({ level, state });
    expect(diskPercent(second)).toBe(64);
    expect(second.clock.elapsedSeconds - state.clock.elapsedSeconds).toBe(47 * 60);
    expect(second.settings.debugLogging).toBe(true);
    expect(second.outcome).toBeNull();
  });

  test("hanging up with orders flowing but the cause still there gets one star", () => {
    const result = hangUp({ level, state: secondCallAt(64), turn: 6 });
    expect(outcomeOf(result)).toBe("hung_up");
    expect(countStars({ level, state: result.state })).toBe(1);
  });

  test("a fixed cause gets two stars when everything was deleted, three when it was not", async () => {
    const turnOff = { do: "turn_off_debug" } as const;
    const careful = await orderAndSayYes(stateWith(), [turnOff, keepFourHours]);
    const reckless = await orderAndSayYes(stateWith(), [turnOff, deleteEverything]);
    expect(countStars({ level, state: careful.state })).toBe(3);
    expect(countStars({ level, state: reckless.state })).toBe(2);
    expect(kindsOf(reckless.state)).toEqual(expect.arrayContaining(["risky_move", "evidence_lost", "cause_fixed"]));
  });

  test("points are 10 for each saved order, 20,000 for each star, and 7,000 for a first-call fix", () => {
    const saved = { kind: "orders_saved", turn: 1, count: 12 } as const;
    const fixed = { settings: { debugLogging: false, releaseUndone: false }, disk: secondCallAt(55).disk };
    const lost = { kind: "evidence_lost", turn: 1 } as const;
    expect(countPoints({ level, state: stateWith({ ...fixed, scoreEvents: [saved] }) })).toBe(67_120);
    expect(countPoints({ level, state: stateWith({ ...fixed, scoreEvents: [saved, lost] }) })).toBe(47_120);
    expect(countPoints({ level, state: { ...secondCallAt(64), scoreEvents: [saved] } })).toBe(20_120);
    expect(countPoints({ level, state: stateWith({ scoreEvents: [saved] }) })).toBe(0);
  });

  test("nothing happens after the call has ended", async () => {
    const { state } = hangUp({ level, state: stateWith(), turn: 1 });
    expect(await order(state, { do: "turn_off_debug" })).toEqual({ state, events: [] });
    expect(hangUp({ level, state, turn: 2 })).toEqual({ state, events: [] });
  });
});
