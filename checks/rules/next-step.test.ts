import { describe, expect, test } from "vitest";
import { nextStep, STEPS } from "@/components/call/next-step";
import { keywordBrain } from "@/game/brain/fake";
import { createGame } from "@/game/play";
import { pretendServer } from "@/game/server";
import type { GameState } from "@/game/shapes";
import { createMemoryStore } from "@/game/store";
import { level1 } from "@/levels/level-1";
import { order, secondCallAt, stateWith } from "../helpers";

async function followHints(from: GameState) {
  const { callId } = from;
  const store = createMemoryStore();
  await store.save(from);
  const game = createGame({ level: level1, brain: keywordBrain, server: pretendServer, store });
  const said: string[] = [];
  for (let state = from; state.outcome === null && said.length < 9; state = (await store.load({ callId })) ?? state) {
    const heard = state.pendingYes.length > 0 ? "yes" : nextStep(state).say.english;
    said.push(heard);
    await game.say({ callId, turn: state.turn + 1, heard });
  }
  return { said, outcome: (await store.load({ callId }))?.outcome };
}

describe("engine", () => {
  test("a player who only says what the hints say wins the first call", async () => {
    const { look, findBig, findCause, stopCause, makeSpace } = STEPS;
    expect(await followHints(stateWith())).toEqual({
      said: [...[look, findBig, findCause, stopCause, makeSpace].map(({ say }) => say.english), "yes"],
      outcome: "won",
    });
  });

  test("the hints also win the second call, and after another way of turning the cause off", async () => {
    expect((await followHints(secondCallAt(64))).outcome).toBe("won");
    expect((await followHints((await order(stateWith(), { do: "undo_release" })).state)).outcome).toBe("won");
  });
});
