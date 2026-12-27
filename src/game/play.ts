import "server-only";
import type { Brain } from "@/game/brain";
import { giveHint, hangUp, isStrayYes, lineIsTrue, momentsIn, reviewCall, sayLine, startCall, startSecondCall, takeTurn, type Told } from "@/game/rules";
import type { PretendServer } from "@/game/server";
import type { BrainForm, GameEvent, GameState, Language, LevelFacts, SpokenLine } from "@/game/shapes";
import type { Store } from "@/game/store";

type GameParts = {
  readonly level: LevelFacts;
  readonly brain: Brain;
  readonly server: PretendServer;
  readonly store: Store;
  readonly onLine?: (line: { readonly written: SpokenLine; readonly used: SpokenLine }) => void;
};

type CallTurn = { readonly callId: string; readonly turn: number };
type Start = { readonly callId: string; readonly language: Language; readonly hints?: boolean };
type Say = CallTurn & { readonly heard: string; readonly signal?: AbortSignal };
type Rewind = { readonly callId: string; readonly from: CallTurn };
type Events = readonly GameEvent[];

const ABOUT_THE_MACHINE = /^\$ (ps|top|free|uptime)\b/;

const join = (facts: readonly SpokenLine[]): SpokenLine => ({
  text: facts.map((fact) => fact.text).join(" "),
  subtitle: facts.map((fact) => fact.subtitle).join(" "),
});

const ids = ({ callId, turn }: GameState) => ({ version: 3, callId, turn }) as const;

const lineEvent = (state: GameState, line: SpokenLine): GameEvent => ({ ...ids(state), type: "line", who: "selvam", ...line });
const stateEvent = (state: GameState): GameEvent => ({ ...ids(state), type: "state", state });

export function createGame({ level, brain, server, store, onLine }: GameParts) {
  async function lineFor(state: GameState, told: Told, { heard, signal }: Say): Promise<SpokenLine> {
    const example = join(told.facts);
    if (told.asked || told.ran.includes("wont_do") || told.ran.every((name) => name === "unclear")) return example;
    if (told.ran.length === 1 && ABOUT_THE_MACHINE.test(told.detail)) return example;
    const fromScreen = told.ran.every((name) => name === "look_up") && told.facts.length === told.ran.length;
    const written = await brain.writeLine({ level, state, heard, who: "selvam", example, detail: told.detail, fromScreen, signal });
    const used = lineIsTrue({ level, state, line: written, told, heard }) ? written : example;
    onLine?.({ written, used });
    return used;
  }

  async function understand(input: Parameters<Brain["understand"]>[0]): Promise<BrainForm> {
    const form = await brain.understand(input);
    if (!isStrayYes({ ...input, form })) return form;
    const again = await brain.understand({ ...input, onlyOrders: true });
    if (again.steps.some((step) => step.do !== "unclear")) return again;
    return { ...again, steps: [{ do: "answer_question", about: "next_step" }] };
  }

  const saveAndSend = async (state: GameState, events: Events): Promise<Events> =>
    (await store.save(state)).success ? events : [];

  async function saveAndEnd(state: GameState, events: Events, ended: Events): Promise<Events> {
    const sent = await saveAndSend(state, events);
    if (sent.length === 0) return [];
    if (state.outcome === null || state.outcome === "second_call") return [...sent, ...ended];
    const saves = await store.history({ callId: state.callId });
    return [...sent, { ...ids(state), type: "review", ...reviewCall({ level, saves, state }) }, ...ended];
  }

  return {
    async start({ callId, language, hints = true }: Start): Promise<Events> {
      const state = startCall({ level, callId, language, hints });
      return saveAndSend(state, [lineEvent(state, sayLine({ level, state }, "opening_first")), stateEvent(state)]);
    },

    async say(order: Say): Promise<Events> {
      const { callId, turn, heard, signal } = order;
      const before = await store.load({ callId });
      if (!before || turn <= before.turn || before.outcome !== null) return [];
      const form = await understand({ level, state: before, heard, signal });
      const result = await takeTurn({ level, state: before, turn, heard, form, server, minutes: level.minutesPerTurn });
      if (!result.told) return [];
      const line = await lineFor(result.state, result.told, order);
      signal?.throwIfAborted();
      const state: GameState = { ...result.state, talk: [...result.state.talk, { who: "selvam", ...line }] };
      const shown = result.events.filter((event) => event.type !== "ended");
      const ended = result.events.filter((event) => event.type === "ended");
      return saveAndEnd(state, [...shown, lineEvent(state, line), stateEvent(state)], ended);
    },

    async pickUpAgain({ callId }: Pick<CallTurn, "callId">): Promise<Events> {
      const before = await store.load({ callId });
      if (before?.outcome !== "second_call") return [];
      const state = startSecondCall({ level, state: before });
      return saveAndSend(state, [lineEvent(state, sayLine({ level, state }, "opening_second")), stateEvent(state)]);
    },

    async hint({ callId, turn }: CallTurn): Promise<Events> {
      const before = await store.load({ callId });
      if (!before) return [];
      const { state, told } = giveHint({ level, state: before, turn });
      if (!told) return [];
      const line = join(told.facts);
      const next: GameState = { ...state, talk: [...state.talk, { who: "selvam", ...line }] };
      return saveAndSend(next, [lineEvent(next, line), stateEvent(next)]);
    },

    async hangUp({ callId, turn }: CallTurn): Promise<Events> {
      const before = await store.load({ callId });
      if (!before) return [];
      const { state, events } = hangUp({ level, state: before, turn: Math.max(turn, before.turn + 1) });
      return events.length === 0 ? [] : saveAndEnd(state, [stateEvent(state)], events);
    },

    async rewind({ callId, from }: Rewind): Promise<Events> {
      const saves = await store.history({ callId: from.callId });
      if (!momentsIn(saves).some((moment) => moment.turn === from.turn)) return [];
      const kept = saves.filter((save) => save.turn < from.turn).map((save) => ({ ...save, callId, rewoundFrom: from }));
      for (const save of kept) await store.save(save);
      const state = kept.at(-1);
      const line = state?.talk.findLast(({ who }) => who === "selvam");
      if (!state || !line) return [];
      return [stateEvent(state), lineEvent(state, { text: line.text, subtitle: line.subtitle ?? line.text })];
    },
  };
}

export type Game = ReturnType<typeof createGame>;
