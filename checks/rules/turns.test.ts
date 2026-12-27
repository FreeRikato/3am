import { describe, expect, test } from "vitest";
import { hasWon, numbersMatchState, passMinutes, startSecondCall } from "@/game/rules";
import { level1 } from "@/levels/level-1";
import {
  deleteEverything,
  diskPercent,
  diskWithLogs,
  keepFourHours,
  order,
  orderAndSayYes,
  outcomeOf,
  stateWith,
} from "../helpers";

const level = level1;
const start = stateWith();
const waitingToDelete = stateWith({ turn: 1, pendingYes: [deleteEverything] });
const afterCleanup = stateWith({ turn: 2, disk: diskWithLogs(90) });

describe("engine", () => {
  test("delete everything asks first and changes nothing", async () => {
    const { state } = await order(start, deleteEverything);
    expect(state.pendingYes).toEqual([deleteEverything]);
    expect(state.disk).toEqual(start.disk);
    expect(state.settings).toEqual(start.settings);
  });

  test("a no changes nothing and drops the question", async () => {
    const { state } = await order(waitingToDelete, { do: "no" });
    expect(state.pendingYes).toEqual([]);
    expect(state.disk).toEqual(start.disk);
    expect(state.settings).toEqual(start.settings);
  });

  test("a yes with no question waiting changes nothing", async () => {
    const { state } = await order(start, { do: "yes" });
    expect(state.disk).toEqual(start.disk);
    expect(state.settings).toEqual(start.settings);
  });

  test("keeping the last 4 hours gives 55 percent", async () => {
    const { state } = await orderAndSayYes(start, keepFourHours);
    expect(diskPercent(state)).toBe(55);
  });

  test("deleting logs alone leads to the second call and is not the full fix", async () => {
    const result = await orderAndSayYes(start, keepFourHours);
    expect(outcomeOf(result)).toBe("second_call");
    expect(hasWon({ level, state: result.state })).toBe(false);
    expect(startSecondCall({ level, state: result.state }).part).toBe(2);
  });

  test("after 47 minutes the disk is about 64 percent", () => {
    const state = passMinutes({ level, state: afterCleanup, minutes: 47 });
    expect(diskPercent(state)).toBe(64);
  });

  test("the disk stops growing once debug logging is off", () => {
    const quiet = { ...afterCleanup, settings: { ...afterCleanup.settings, debugLogging: false } };
    expect(diskPercent(passMinutes({ level, state: quiet, minutes: 47 }))).toBe(55);
  });

  test("debug off, then clearing the logs, wins", async () => {
    const quiet = await order(start, { do: "turn_off_debug" });
    expect(hasWon({ level, state: quiet.state })).toBe(false);
    const result = await orderAndSayYes(quiet.state, keepFourHours);
    expect(outcomeOf(result)).toBe("won");
    expect(hasWon({ level, state: result.state })).toBe(true);
  });

  test("clearing the logs, then debug off in the second call, wins", async () => {
    const cleared = await orderAndSayYes(start, keepFourHours);
    const secondCall = startSecondCall({ level, state: cleared.state });
    const result = await order(secondCall, { do: "turn_off_debug" });
    expect(outcomeOf(result)).toBe("won");
    expect(hasWon({ level, state: result.state })).toBe(true);
  });

  test("undoing the release and clearing the logs wins", async () => {
    const undone = await orderAndSayYes(start, { do: "undo_release" });
    const result = await orderAndSayYes(undone.state, keepFourHours);
    expect(hasWon({ level, state: result.state })).toBe(true);
  });

  test("a repeated turn applies once", async () => {
    const once = await order(waitingToDelete, { do: "yes" }, 2);
    expect(once.state.disk.logsGb).toBe(0);
    const twice = await order(once.state, { do: "yes" }, 2);
    expect(twice).toEqual({ state: once.state, events: [] });
  });

  test("a late turn changes nothing", async () => {
    const later = stateWith({ turn: 5 });
    expect(await order(later, { do: "turn_off_debug" }, 3)).toEqual({ state: later, events: [] });
  });

  test("a spoken number has to match the game state", () => {
    expect(numbersMatchState({ level, state: afterCleanup, line: "Disk இப்போ 55 percent" })).toBe(true);
    expect(numbersMatchState({ level, state: afterCleanup, line: "Disk இப்போ 40 percent" })).toBe(false);
  });
});
