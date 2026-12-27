import { describe, expect, test } from "vitest";
import { startSecondCall, takeTurn } from "@/game/rules";
import { pretendServer } from "@/game/server";
import type { Action } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { deleteEverything, diskPercent, fillForm, keepFourHours, order, orderAndSayYes, outcomeOf, stateWith } from "../helpers";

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

  const sayYesAs = async (heard: string) => {
    const asked = await order(start, deleteEverything);
    const form = fillForm({ do: "yes" });
    return takeTurn({ level: level1, state: asked.state, turn: 2, heard, form, server: pretendServer, minutes: 2 });
  };

  test.each([
    "Don't delete", "no no wait", "yes, no, don't delete it", "வேண்டாம்", "delete பண்ணாத", "delete பண்ண வேணாம்",
    "ஆமா, delete பண்ண வேண்டாம்", "मत करो", "नहीं", "हाँ, delete मत करो", "check मत करो, delete भी मत करो",
    "हाँ, डिलीट मत करना", "मत मिटाओ", "हाँ रुको, मत करना",
  ])("%j never counts as a yes", async (heard) => {
    expect((await sayYesAs(heard)).state.disk).toEqual(start.disk);
  });

  test.each([
    "Yes, don't worry, go ahead", "ஆமா, confirm, வேற எதையும் check பண்ண வேணாம்", "ஆமா, வேற எதுவும் பாக்க வேண்டாம்",
    "हाँ, कुछ और check मत करो, कर दो", "Yes, no problem",
    "हाँ बस अभी करो, चेक मत करना!", "हाँ बस अभी रीसेट मारो, कुछ मत देखना!", "हाँ अब और टाइम मत वेस्ट करो, कर दो",
    "हाँ यार अब और मत पूछो, बस डिलीट मारो", "हाँ, मत रुको", "ஆமா, time waste பண்ணாத",
  ])("%j counts as a yes", async (heard) => {
    expect((await sayYesAs(heard)).state.disk.logsGb).toBe(0);
  });

  test("a new number in place of the old question asks only the new question", async () => {
    const asked = await order(start, deleteEverything);
    const { told } = await order(asked.state, [{ do: "no" }, keepFourHours]);
    expect(told?.facts).toHaveLength(1);
    expect(told?.facts[0]?.subtitle).toMatch(/last 4 hours/);
  });

  const answer = async (heard: string, ...steps: readonly Action[]) => {
    const asked = await order(start, deleteEverything);
    const form = fillForm(...steps);
    return takeTurn({ level: level1, state: asked.state, turn: 2, heard, form, server: pretendServer, minutes: 2 });
  };

  test("a yes that repeats the delete runs it once and does not ask again", async () => {
    const { state, told } = await answer("yes, delete everything and restart", { do: "yes" }, deleteEverything, { do: "restart" });
    expect(state.disk.logsGb).toBe(0);
    expect(state.pendingYes).toEqual([]);
    expect(told?.ran).toEqual(["delete_logs", "restart"]);
  });

  test("saying yes and repeating the very same delete counts as the yes", async () => {
    for (const heard of ["Yes, delete everything", "ஆமா, எல்லாம் delete பண்ணு", "हाँ, सब delete करो"]) {
      expect((await answer(heard, deleteEverything)).state.disk.logsGb, heard).toBe(0);
    }
  });

  test("changing the delete, or refusing it, does not run it", async () => {
    const changed = await answer("Yes, but keep 4 hours", keepFourHours);
    const refused = await answer("Yes, no, don't delete everything", deleteEverything);
    for (const { state } of [changed, refused]) expect(state.disk).toEqual(start.disk);
    expect(changed.state.pendingYes).toEqual([keepFourHours]);
  });

  test("a yes with nothing waiting is skipped when there is something else to do", async () => {
    const { told } = await order(start, [{ do: "yes" }, { do: "restart" }]);
    expect(told?.facts.map((fact) => fact.subtitle)).toEqual([level1.lines.restarted_full.english]);
  });

  test("a step that was already waiting is not done twice when the yes repeats it", async () => {
    const asked = await order(start, [deleteEverything, turnOff, { do: "restart" }]);
    const form = fillForm({ do: "yes" }, turnOff, { do: "restart" });
    const { told } = await takeTurn({ level: level1, state: asked.state, turn: 2, heard: "Yes, turn it off and restart", form, server: pretendServer, minutes: 2 });
    expect(told?.ran).toEqual(["delete_logs", "turn_off_debug", "restart"]);
  });

  test("the same answer is said once in one turn", async () => {
    const { told } = await order(start, [{ do: "check_disk" }, { do: "look_up", command: "df -h" }]);
    expect(told?.facts).toHaveLength(1);
    const refused = await order(start, [{ do: "look_up", command: "rm x" }, { do: "look_up", command: "kill 1" }]);
    expect(refused.told?.facts).toHaveLength(1);
  });

  test("an exact repeat in one turn is done once", async () => {
    const check = { do: "check_disk" } as const;
    const { told, events } = await order(start, [check, check, { do: "restart" }]);
    expect(told?.ran).toEqual(["check_disk", "restart"]);
    expect(events.filter((event) => event.type === "screen")).toHaveLength(2);
    expect((await order(start, [keepFourHours, keepFourHours])).state.pendingYes).toEqual([keepFourHours]);
    expect((await order(start, [{ do: "open_page", page: "shop" }, { do: "open_page", page: "graphs" }])).told?.ran).toHaveLength(2);
    expect((await order(start, [{ do: "yes" }, { do: "yes" }])).told?.facts).toHaveLength(1);
  });

  test("a yes with a changed delete does not run the old one", async () => {
    const { state } = await answer("Yes, but keep 4 hours", { do: "yes" }, keepFourHours);
    expect(state.disk).toEqual(start.disk);
    expect(state.pendingYes).toEqual([keepFourHours]);
  });

  test("a question while a delete is waiting keeps it waiting", async () => {
    const asked = await order(start, keepFourHours);
    const { state } = await order(asked.state, { do: "answer_question", about: "deleting" });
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
