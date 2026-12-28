import { describe, expect, test } from "vitest";
import { giveHint } from "@/game/rules";
import { level1 } from "@/levels/level-1";
import { keepFourHours, order, secondCallAt, stateWith } from "../helpers";

const level = level1;

describe("engine", () => {
  test("a hint in each call offers the next look, and a yes runs it", async () => {
    for (const [state, line, command] of [
      [stateWith(), "hint_first", /du -sh/],
      [secondCallAt(64), "hint_second", /LOG_LEVEL/],
    ] as const) {
      const hint = giveHint({ level, state, turn: state.turn + 1 });
      expect(hint.told?.facts[0]?.subtitle).toBe(level.lines[line].english);
      expect(hint.state.clock).toEqual(state.clock);
      const { events } = await order(hint.state, { do: "yes" });
      expect(events.find((event) => event.type === "screen")?.command).toMatch(command);
    }
  });

  test("an offer is forgotten once the player asks for something else", async () => {
    const hint = giveHint({ level, state: stateWith(), turn: 1 });
    const { state } = await order(hint.state, { do: "restart" });
    const { told } = await order(state, { do: "yes" });
    expect(told?.facts[0]?.subtitle).toBe(level.lines.nothing_waiting.english);
  });

  test("no hint offers a look that is already done", async () => {
    const { state } = await order(stateWith(), { do: "find_big" });
    expect(giveHint({ level, state, turn: 9 })).toEqual({ state, events: [] });
  });

  test("no hint when hints are off, a question is waiting, or the call is over", () => {
    for (const state of [
      stateWith({ hints: false }),
      stateWith({ pendingYes: [keepFourHours] }),
      stateWith({ outcome: "lost" }),
    ]) {
      expect(giveHint({ level, state, turn: 9 })).toEqual({ state, events: [] });
    }
  });
});
