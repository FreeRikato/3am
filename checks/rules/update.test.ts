import { describe, expect, test } from "vitest";
import { keywordBrain } from "@/game/brain/fake";
import { createGame } from "@/game/play";
import { startSecondCall, takeTurn } from "@/game/rules";
import { pretendServer } from "@/game/server";
import type { Action, GameEvent, GameState } from "@/game/shapes";
import { createMemoryStore } from "@/game/store";
import { level1 } from "@/levels/level-1";
import { deleteEverything, fillForm, keepFourHours, order, orderAndSayYes, secondCallAt, stateWith } from "../helpers";

const { karthik } = level1.team;
type Update = Extract<Action, { do: "tell_client" }>;
const update = (broke: Update["broke"], done: Update["done"], fixed: Update["fixed"]): Update => ({ do: "tell_client", broke, done, fixed });
const saidBy = (facts: readonly { who: string; subtitle: string }[] = []) => facts.map(({ who, subtitle }) => `${who}: ${subtitle}`);
const ASKS = `karthik: ${karthik.want_update}`;

async function playAll(...orders: readonly (Action | readonly Action[])[]): Promise<{ state: GameState; said: string[][] }> {
  let state = stateWith();
  const said: string[][] = [];
  for (const one of orders) {
    if (state.outcome === "second_call") state = startSecondCall({ level: level1, state });
    const { told, ...result } = await order(state, one);
    state = { ...result.state, talk: [...result.state.talk, ...(told?.facts ?? [])] };
    said.push(saidBy(told?.facts));
  }
  return { state, said };
}

describe("engine", () => {
  test("Karthik asks once, after the player has seen what is wrong", async () => {
    const { said } = await playAll({ do: "check_errors" }, { do: "find_big" }, { do: "check_disk" }, { do: "restart" }, { do: "find_log_writer" });
    expect(said.map((lines) => lines.includes(ASKS))).toEqual([false, true, false, false, false]);
    expect(said[1]?.[0]).toMatch(/^selvam: /);
  });

  test("he never asks while a question waits, on the turn that asks it, or on the last turn of a call", async () => {
    const looked = (await playAll({ do: "check_errors" })).state;
    for (const steps of [[{ do: "find_big" }, keepFourHours], [keepFourHours]] as const) {
      const asked = await order(looked, steps);
      expect(saidBy(asked.told?.facts)).not.toContain(ASKS);
      const other = await order(asked.state, { do: "check_disk" });
      expect(other.state.pendingYes).toHaveLength(1);
      expect(saidBy(other.told?.facts)).not.toContain(ASKS);
      expect(saidBy((await order(asked.state, { do: "yes" })).told?.facts)).not.toContain(ASKS);
    }
  });

  test("in the second call he asks early, and not when the disk is nearly full", async () => {
    expect(saidBy((await order(secondCallAt(64), { do: "check_disk" })).told?.facts)).toContain(ASKS);
    expect(saidBy((await order(secondCallAt(88), { do: "check_disk" })).told?.facts)).not.toContain(ASKS);
  });

  const debugOff = { debugLogging: false, releaseUndone: false };
  test.each<[string, Update, GameState, string, "yes" | "no"]>([
    ["all three, still down", update("disk_full", "still_working", "not_yet"), stateWith(), karthik.update_clear, "yes"],
    ["all three, cleared", update("disk_full", "cleared_logs", "not_yet"), { ...secondCallAt(70), scoreEvents: [{ kind: "app_back", turn: 3 }] }, karthik.update_clear, "yes"],
    ["all three, cause off", update("debug_logging", "stopped_cause", "not_yet"), stateWith({ settings: debugOff }), karthik.update_clear, "yes"],
    ["fixed too early, still down", update("disk_full", "cleared_logs", "all_fixed"), stateWith(), karthik.update_fixed, "no"],
    ["fixed too early, still climbing", update("disk_full", "cleared_logs", "all_fixed"), { ...secondCallAt(70), scoreEvents: [{ kind: "app_back", turn: 3 }] }, karthik.update_fixed, "no"],
    ["something not done yet", update("disk_full", "cleared_logs", "not_yet"), stateWith(), karthik.update_unsure, "no"],
    ["a cause that is not on", update("disk_full", "stopped_cause", "not_yet"), stateWith(), karthik.update_unsure, "no"],
    ["nothing about what broke", update("not_said", "still_working", "not_yet"), stateWith(), karthik.update_vague, "no"],
    ["a made up cause", update("other", "still_working", "not_yet"), stateWith(), karthik.update_vague, "no"],
    ["nothing about what was done", update("disk_full", "not_said", "not_yet"), stateWith(), karthik.update_vague, "no"],
  ])("%s: code compares it with the real state", async (_, step, state, line, shown) => {
    const { game, store } = await callAt(state);
    const result = await order(state, step);
    expect(saidBy(result.told?.facts)).toEqual([`karthik: ${line}`]);
    await store.save({ ...result.state, callId: "call-1", turn: state.turn + 1 });
    expect(explains(await game.hangUp({ callId: "call-1", turn: state.turn + 2 }))).toBe(shown);
  });

  async function callAt(state: GameState) {
    const store = createMemoryStore();
    await store.save(state);
    return { store, game: createGame({ level: level1, brain: keywordBrain, server: pretendServer, store }) };
  }
  const explains = (events: readonly GameEvent[]) =>
    events.flatMap((event) => (event.type === "review" ? event.skills : [])).find(({ habit }) => habit === "explain")?.shown;

  test("ignoring him costs the skill and nothing else, and never being asked is no chance yet", async () => {
    const looks: Action[] = [{ do: "check_errors" }, { do: "find_log_writer" }];
    const { state } = await playAll(...looks);
    const { game, store } = await callAt(state);
    expect(state.update.asked).toBe(true);
    for (const heard of ["Turn off debug logging, then clear the logs", "Yes"]) {
      const at = await store.load({ callId: "call-1" });
      const events = await game.say({ callId: "call-1", turn: (at?.turn ?? 0) + 1, heard });
      expect(events.some((event) => event.type === "line" && event.who === "karthik")).toBe(false);
      if (heard === "Yes") {
        expect(events.find((event) => event.type === "ended")).toMatchObject({ outcome: "won", stars: 3 });
        expect(explains(events)).toBe("no");
      }
    }
    const { game: quick } = await callAt(stateWith());
    expect(explains(await quick.hangUp({ callId: "call-1", turn: 1 }))).toBe("not_yet");
  });

  test("a false claim still counts after a better one, and telling him takes no game time", async () => {
    const { game, store } = await callAt(stateWith());
    await game.say({ callId: "call-1", turn: 1, heard: "Tell the client it is fixed" });
    await game.say({ callId: "call-1", turn: 2, heard: "Tell the client the disk is full, we are working on it, not fixed yet" });
    const state = await store.load({ callId: "call-1" });
    expect(state?.update.told).toMatchObject([{ tooEarly: true, clear: false }, { tooEarly: false, clear: true }]);
    expect(state?.clock.elapsedSeconds).toBe(0);
    expect(explains(await game.hangUp({ callId: "call-1", turn: 3 }))).toBe("no");
  });

  test("he does not ask a player who has already told him", async () => {
    const { said } = await playAll(update("disk_full", "still_working", "not_yet"), { do: "check_errors" }, { do: "find_big" }, { do: "check_disk" });
    expect(said.flat()).not.toContain(ASKS);
  });

  test.each([
    ["The disk got full of logs. We're clearing them, but it's not fixed yet.", false],
    ["Tell the client we are deleting the old logs", false],
    ["Disk full, logs delete பண்ணிட்டு இருக்கோம்னு சொல்லு", false],
    ["बोलो कि logs delete कर रहे हैं", false],
    ["Logs நிறைஞ்சு disk full ஆயிடுச்சு, clear பண்ணிட்டு இருக்கோம், இன்னும் முடியல", false],
    ["Disk full है, delete कर रहे हैं, अभी बाकी है", false],
    ["Tell them the disk is full. Delete the old logs.", true],
    ["Say we're on it, and clear the logs", true],
    ["Selvam, the logs have to go. Karthik, say we're on it.", true],
    ["Disk full-னு சொல்லு. பழைய logs delete பண்ணு", true],
    ["बोलो disk full है। पुराने logs delete कर दो", true],
  ])("%j to Karthik also asks Selvam to delete: %s", async (heard, isOrder) => {
    const form = fillForm(update("disk_full", "still_working", "not_yet"), keepFourHours);
    const { state } = await takeTurn({ level: level1, state: stateWith(), turn: 1, heard, form, server: pretendServer, minutes: 2 });
    expect(state.pendingYes).toEqual(isOrder ? [keepFourHours] : []);
    expect(state.update.told).toHaveLength(1);
  });

  test.each([
    ["Logs நிறைஞ்சு disk full ஆயிடுச்சு, clear பண்ணிட்டு இருக்கோம், இன்னும் முடியல", karthik.update_clear],
    ["The disk filled up and we're deleting the old logs now, it's not over", karthik.update_clear],
    ["Disk full हो गई थी, logs हटा रहे हैं, अभी ठीक नहीं हुआ", karthik.update_clear],
    ["The disk filled up. We cleared the logs, it's not over", karthik.update_unsure],
    ["Disk full, logs clear பண்ணிட்டோம், இன்னும் முடியல", karthik.update_unsure],
  ])("%j: doing it now is not the same as done", async (heard, line) => {
    const form = fillForm(update("disk_full", "cleared_logs", "not_yet"));
    const { told } = await takeTurn({ level: level1, state: stateWith(), turn: 1, heard, form, server: pretendServer, minutes: 0 });
    expect(told?.facts.map(({ text }) => text)).toEqual([line]);
  });

  test("right after his question, 'we are clearing them' is the answer to it, even when the AI only hears a delete", async () => {
    const asked = stateWith({ update: { asked: true, told: [] }, talk: [{ who: "karthik", text: karthik.want_update }] });
    const answer = async (heard: string, state = asked) =>
      takeTurn({ level: level1, state, turn: 1, heard, form: fillForm(keepFourHours), server: pretendServer, minutes: 2 });
    const { state, told } = await answer("The disk got full of logs. We're clearing them, but it's not fixed yet.");
    expect(state.pendingYes).toEqual([]);
    expect(told?.facts.map(({ text }) => text)).toEqual([karthik.update_clear]);
    expect((await answer("Delete the old logs")).state.pendingYes).toEqual([keepFourHours]);
    expect((await answer("We're clearing them", stateWith())).state.pendingYes).toEqual([keepFourHours]);
  });

  test("on the winning turn Karthik says one thing, not two that disagree", async () => {
    const { told } = await order(secondCallAt(70), [update("not_said", "still_working", "not_yet"), { do: "turn_off_debug" }]);
    expect(told?.facts.filter(({ who }) => who === "karthik").map(({ text }) => text)).toEqual([karthik.update_vague]);
  });

  test("telling him something never touches a waiting delete", async () => {
    const waiting = (await order(stateWith(), deleteEverything)).state;
    const { state, told } = await order(waiting, update("disk_full", "cleared_logs", "all_fixed"));
    expect(state.disk.logsGb).toBe(180);
    expect(state.pendingYes).toEqual([deleteEverything]);
    expect(saidBy(told?.facts)).toEqual([`karthik: ${karthik.update_fixed}`, `selvam: ${level1.lines.still_waiting.english}`]);
    expect((await orderAndSayYes(stateWith(), deleteEverything)).state.disk.logsGb).toBe(0);
  });
});
