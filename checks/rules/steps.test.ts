import { describe, expect, test } from "vitest";
import { startSecondCall } from "@/game/rules";
import { level1 } from "@/levels/level-1";
import { deleteEverything, diskPercent, keepFourHours, order, orderAndSayYes, outcomeOf, stateWith } from "../helpers";

const start = stateWith();
const turnOff = { do: "turn_off_debug" } as const;

describe("engine", () => {
  test("two steps run in order, and the delete still asks", async () => {
    const { state } = await order(start, [turnOff, keepFourHours]);
    expect(state.settings.debugLogging).toBe(false);
    expect(state.pendingYes).toEqual([keepFourHours]);
    expect(state.disk).toEqual(start.disk);
    expect(outcomeOf(await order(state, { do: "yes" }))).toBe("won");
  });

  test("a delete first keeps the next step waiting for the yes", async () => {
    const asked = await order(start, [keepFourHours, turnOff]);
    expect(asked.state.pendingYes).toEqual([keepFourHours, turnOff]);
    expect(asked.state.settings.debugLogging).toBe(true);
    expect(outcomeOf(await order(asked.state, { do: "yes" }))).toBe("won");
  });

  test("a no drops every waiting step", async () => {
    const asked = await order(start, [keepFourHours, turnOff]);
    const { state } = await order(asked.state, { do: "no" });
    expect(state.pendingYes).toEqual([]);
    expect(state.settings.debugLogging).toBe(true);
    expect(state.disk).toEqual(start.disk);
  });

  test("no, then a new number, asks again with the new number", async () => {
    const asked = await order(start, deleteEverything);
    const { state } = await order(asked.state, [{ do: "no" }, keepFourHours]);
    expect(state.pendingYes).toEqual([keepFourHours]);
    expect(state.disk).toEqual(start.disk);
  });

  test("a yes in the same breath as the delete does not count", async () => {
    for (const steps of [[deleteEverything, { do: "yes" }], [{ do: "yes" }, deleteEverything]] as const) {
      const { state } = await order(start, steps);
      expect(state.disk).toEqual(start.disk);
      expect(state.pendingYes).toEqual([deleteEverything]);
    }
  });

  test("each delete needs its own yes", async () => {
    const { state } = await orderAndSayYes(start, [keepFourHours, deleteEverything]);
    expect(diskPercent(state)).toBe(55);
    expect(state.pendingYes).toEqual([deleteEverything]);
    expect(state.outcome).toBeNull();
  });

  test("words that sound like a no never count as a yes", async () => {
    const asked = await order(start, deleteEverything);
    for (const heard of ["Don't delete", "no no wait", "வேண்டாம்", "delete பண்ணாத", "मत करो", "नहीं"]) {
      const { takeTurn } = await import("@/game/rules");
      const { pretendServer } = await import("@/game/server");
      const form = { steps: [{ do: "yes" as const }], say: "Okay." };
      const { state } = await takeTurn({ level: level1, state: asked.state, turn: 2, heard, form, server: pretendServer, minutes: 2 });
      expect(state.disk, heard).toEqual(start.disk);
    }
  });

  test("a question while a delete is waiting keeps it waiting", async () => {
    const asked = await order(start, keepFourHours);
    const { state } = await order(asked.state, { do: "answer_question" });
    expect(state.pendingYes).toEqual([keepFourHours]);
    expect(state.disk).toEqual(start.disk);
  });

  test("a delete says what stays and what is lost before it runs", async () => {
    const some = await order(start, keepFourHours);
    expect(some.told?.facts.at(-1)?.subtitle).toMatch(/last 4 hours.*stay.*can't get them back.*Sure\?/);
    const all = await order(start, deleteEverything);
    expect(all.told?.facts.at(-1)?.subtitle).toMatch(/no logs stay.*Sure\?/);
  });

  test("the player's language is used for every line", async () => {
    const { told } = await order({ ...start, language: "tamil" }, keepFourHours);
    expect(told?.facts[0]?.text).toMatch(/Sure-ஆ\?/);
    expect(told?.facts[0]?.subtitle).toMatch(/Sure\?/);
  });

  test("keeping almost everything still leaves room to play the second call", async () => {
    const { state } = await orderAndSayYes(start, { do: "delete_logs", keep_last_hours: 7.5 });
    const second = startSecondCall({ level: level1, state });
    expect(second.outcome).toBeNull();
    expect(diskPercent(second)).toBeLessThan(100);
  });
});
