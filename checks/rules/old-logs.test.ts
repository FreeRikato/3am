import { describe, expect, test } from "vitest";
import { createGame } from "@/game/play";
import { languageSchema, type Action, type GameState } from "@/game/shapes";
import { pretendServer } from "@/game/server";
import { createMemoryStore } from "@/game/store";
import { level1 } from "@/levels/level-1";
import { deleteEverything, keepFourHours, order, stateWith } from "../helpers";

const LEFT = level1.lines.old_logs_left;
const causeGone = (changes: Partial<GameState> = {}) => stateWith({ settings: { debugLogging: false, releaseUndone: false }, ...changes });
const subtitles = async (state: GameState, ...steps: Action[]) =>
  (await order(state, steps)).told?.facts.filter(({ who }) => who === "selvam").map(({ subtitle }) => subtitle) ?? [];

const asksWhy: readonly Action[] = [
  { do: "check_errors" }, { do: "check_disk" }, { do: "restart" }, { do: "turn_off_debug" }, { do: "find_log_writer" }, { do: "undo_release" },
  { do: "answer_question", about: "problem" }, { do: "answer_question", about: "next_step" }, { do: "ask_team", about: "orders" },
];

describe("engine", () => {
  test.each(asksWhy)("with the cause gone and the disk still full, $do says the old logs are what is left", async (action) => {
    expect(await subtitles(causeGone(), action)).toContain(LEFT.english);
  });

  test("the turn that fixes the cause says it at once", async () => {
    expect(await subtitles(stateWith(), { do: "turn_off_debug" })).toContain(LEFT.english);
    expect(await subtitles(stateWith(), { do: "undo_release" })).toContain(LEFT.english);
  });

  test("it is not said while the cause is still there, once there is room, or on top of his own question", async () => {
    for (const action of asksWhy.filter((step) => step.do !== "turn_off_debug" && step.do !== "undo_release")) {
      expect(await subtitles(stateWith(), action)).not.toContain(LEFT.english);
      expect(await subtitles(causeGone({ disk: { ...level1.disk, logsGb: 90 } }), action)).not.toContain(LEFT.english);
    }
    for (const erase of [keepFourHours, deleteEverything]) {
      expect(await subtitles(stateWith(), { do: "turn_off_debug" }, erase)).not.toContain(LEFT.english);
    }
  });

  test.each(languageSchema.options)("it is said word for word in %s, even when the brain would leave it out", async (language) => {
    const brain = {
      understand: async () => ({ steps: [{ do: "turn_off_debug" } as const], say: "off" }),
      writeLine: async () => ({ text: "Okay.", subtitle: "Okay." }),
      inEnglish: async ({ heard }: { readonly heard: string }) => heard,
    };
    const game = createGame({ level: level1, brain, server: pretendServer, store: createMemoryStore() });
    await game.start({ callId: "left", language });
    const events = await game.say({ callId: "left", turn: 1, heard: "Turn off debug logging" });
    const lines = events.flatMap((event) => (event.type === "line" && event.who === "selvam" ? [event.text] : []));
    expect(lines.join(" ")).toContain(LEFT[language]);
  });
});
