import "server-only";
import type { Brain } from "@/game/brain";
import { hangUp, lineIsTrue, sayLine, startCall, startSecondCall, takeTurn, type Told } from "@/game/rules";
import { SarvamProblem } from "@/game/sarvam/client";
import type { PretendServer } from "@/game/server";
import type { GameEvent, GameState, Language, LevelFacts, SpokenLine } from "@/game/shapes";
import type { Store } from "@/game/store";

type GameParts = {
  readonly level: LevelFacts;
  readonly brain: Brain;
  readonly server: PretendServer;
  readonly store: Store;
  readonly onLine?: (line: { readonly written: SpokenLine; readonly used: SpokenLine }) => void;
};

type CallTurn = { readonly callId: string; readonly turn: number };
type Events = readonly GameEvent[];

const join = (facts: readonly SpokenLine[]): SpokenLine => ({
  text: facts.map((fact) => fact.text).join(" "),
  subtitle: facts.map((fact) => fact.subtitle).join(" "),
});

const ids = ({ callId, turn }: GameState) => ({ version: 2, callId, turn }) as const;

export function createGame({ level, brain, server, store, onLine }: GameParts) {
  async function lineFor(state: GameState, told: Told, heard: string): Promise<SpokenLine> {
    const example = join(told.facts);
    if (told.asked || told.ran.every((name) => name === "unclear")) return example;
    const written = await brain.writeLine({ level, state, heard, who: "selvam", example, detail: told.detail });
    const used = lineIsTrue({ level, state, line: written, told, heard }) ? written : example;
    onLine?.({ written, used });
    return used;
  }

  const saveAndSend = async (state: GameState, events: Events): Promise<Events> =>
    (await store.save(state)).success ? events : [];

  return {
    async start({ callId, language }: { readonly callId: string; readonly language: Language }): Promise<Events> {
      const state = startCall({ level, callId, language });
      const lines = level.opening.firstCall.map(
        ({ who, text }): GameEvent => ({ ...ids(state), type: "line", who, text, subtitle: text }),
      );
      return saveAndSend(state, [...lines, { ...ids(state), type: "state", state }]);
    },

    async say({ callId, turn, heard }: CallTurn & { readonly heard: string }): Promise<Events> {
      const before = await store.load({ callId });
      if (!before || turn <= before.turn || before.outcome !== null) return [];
      const form = await brain.understand({ level, state: before, heard }).catch((error: unknown) => {
        if (error instanceof SarvamProblem) return error;
        throw error;
      });
      if (form instanceof SarvamProblem) return [{ ...ids(before), turn, type: "error", message: `${form.message}.` }];
      const result = await takeTurn({ level, state: before, turn, heard, form, server, minutes: level.minutesPerTurn });
      if (!result.told) return [];
      const line = await lineFor(result.state, result.told, heard);
      const state: GameState = { ...result.state, talk: [...result.state.talk, { who: "selvam", text: line.text }] };
      const shown = result.events.filter((event) => event.type !== "ended");
      const ended = result.events.filter((event) => event.type === "ended");
      return saveAndSend(state, [
        ...shown,
        { ...ids(state), type: "line", who: "selvam", ...line },
        { ...ids(state), type: "state", state },
        ...ended,
      ]);
    },

    async pickUpAgain({ callId }: Pick<CallTurn, "callId">): Promise<Events> {
      const before = await store.load({ callId });
      if (before?.outcome !== "second_call") return [];
      const started = startSecondCall({ level, state: before });
      const climbing = sayLine({ level, state: started }, "disk_climbing");
      const state: GameState = { ...started, talk: [...started.talk, { who: "selvam", text: climbing.text }] };
      const lines = level.opening.secondCall.map(
        ({ who, text }): GameEvent => ({ ...ids(state), type: "line", who, text, subtitle: text }),
      );
      return saveAndSend(state, [
        ...lines,
        { ...ids(state), type: "line", who: "selvam", ...climbing },
        { ...ids(state), type: "state", state },
      ]);
    },

    async hangUp({ callId, turn }: CallTurn): Promise<Events> {
      const before = await store.load({ callId });
      if (!before) return [];
      const { state, events } = hangUp({ level, state: before, turn });
      return events.length === 0 ? [] : saveAndSend(state, [{ ...ids(state), type: "state", state }, ...events]);
    },
  };
}

export type Game = ReturnType<typeof createGame>;
