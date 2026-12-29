import "server-only";
import type { Brain } from "@/game/brain";
import { endedEvent, giveHint, giveNudge, hangUp, isStrayYes, lineIsTrue, momentsIn, MOST_SPEAKERS, passMinutes, reviewCall, sinceThePlayer, startCall, startSecondCall, takeTurn, type Said, type Told } from "@/game/rules";
import type { PretendServer } from "@/game/server";
import { diskWhileClearing } from "@/game/server/files";
import type { BrainForm, GameEvent, GameState, Language, LevelFacts, Outcome, SpokenLine, TeamNames, Teammate } from "@/game/shapes";
import type { MadeForm } from "@/game/shapes/made";
import { isMainLanguage } from "@/game/shapes/talk";
import type { Store } from "@/game/store";

type GameParts = {
  readonly level: LevelFacts;
  readonly brain: Brain;
  readonly server: PretendServer;
  readonly store: Store;
  readonly onLine?: (line: { readonly written: SpokenLine; readonly used: SpokenLine }) => void;
};

type CallTurn = { readonly callId: string; readonly turn: number };
type Start = { readonly callId: string; readonly language: Language; readonly hints?: boolean; readonly names?: TeamNames; readonly made?: MadeForm };
type Say = CallTurn & { readonly heard: string; readonly signal?: AbortSignal };
type Rewind = { readonly callId: string; readonly from: CallTurn };
type Events = readonly GameEvent[];

const ABOUT_THE_MACHINE = /^\$ (ps|top|free|uptime)\b/;

const join = (facts: readonly SpokenLine[]): SpokenLine => ({
  text: facts.map((fact) => fact.text).join(" "),
  subtitle: facts.map((fact) => fact.subtitle).join(" "),
});

const ids = ({ callId, turn }: GameState) => ({ version: 3, callId, turn }) as const;

const lineEvent = (state: GameState, line: Said): GameEvent => ({ ...ids(state), type: "line", ...line });
const stateEvent = (state: GameState): GameEvent => ({ ...ids(state), type: "state", state });

function lastSaid(state: GameState): Events {
  return sinceThePlayer(state)
    .slice(-MOST_SPEAKERS)
    .flatMap(({ who, spokenIn, text, subtitle }) => (who === "player" || !spokenIn || !subtitle ? [] : [lineEvent(state, { who, spokenIn, text, subtitle })]));
}

export function createGame({ level, brain, server, store, onLine }: GameParts) {
  async function linesFor(state: GameState, told: Told, order: Say): Promise<readonly Said[]> {
    const speakers = [...new Set(told.facts.map(({ who }) => who))];
    const parts = speakers.map((who) => ({ ...told, facts: told.facts.filter((fact) => fact.who === who) }));
    return Promise.all(
      parts.map(async (part) => {
        const [{ who, spokenIn } = { who: "selvam", spokenIn: state.language } as const] = part.facts;
        const reword = who !== "customer" && speakers.length === 1 ? teamLine(state, part, order, who) : join(part.facts);
        return { who, spokenIn, ...(await (who === "selvam" ? selvamsLine(state, part, order) : reword)) };
      }),
    );
  }

  async function teamLine(state: GameState, told: Told, { heard, signal }: Say, who: Teammate): Promise<SpokenLine> {
    const example = join(told.facts);
    if (!state.talk.some((line) => line.text === example.text)) return example;
    const written = await brain.writeLine({ level, state, heard, who, example, signal });
    return lineIsTrue({ level, state, who, line: written, told, heard }) ? written : example;
  }

  async function selvamsLine(state: GameState, told: Told, { heard, signal }: Say): Promise<SpokenLine> {
    const example = join(told.facts);
    if (told.facts.some(({ text }) => text === level.lines.old_logs_left[state.language])) return example;
    if (!isMainLanguage(state.language)) return example;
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

  async function endedAlready(state: GameState, outcome: Outcome): Promise<Events> {
    const ended = [stateEvent(state), endedEvent({ level, state }, outcome)];
    if (outcome === "second_call") return ended;
    const saves = await store.history({ callId: state.callId });
    return [{ ...ids(state), type: "review", ...reviewCall({ level, saves, state }) }, ...ended];
  }

  async function breakSilence({ callId, turn }: CallTurn, speak: typeof giveHint): Promise<Events> {
    const before = await store.load({ callId });
    if (!before) return [];
    const { state, told } = speak({ level, state: before, turn });
    if (!told) return [];
    const next: GameState = { ...state, talk: [...state.talk, ...told.facts] };
    return saveAndSend(next, [...told.facts.map((line) => lineEvent(next, line)), stateEvent(next)]);
  }

  return {
    async start({ callId, language, hints = true, names }: Start): Promise<Events> {
      const state: GameState = { ...startCall({ level, callId, language, hints }), ...(names ? { names } : {}) };
      return saveAndSend(state, [...lastSaid(state), stateEvent(state)]);
    },

    async say(order: Say): Promise<Events> {
      const { callId, turn, heard, signal } = order;
      const before = await store.load({ callId });
      if (!before || turn <= before.turn || before.outcome !== null) return [];
      const form = await understand({ level, state: before, heard, signal });
      const minutes = form.steps.every((step) => step.do === "tell_client") ? 0 : level.minutesPerTurn;
      const result = await takeTurn({ level, state: before, turn, heard, form, server, minutes });
      if (!result.told) return [];
      const lines = await linesFor(result.state, result.told, order);
      signal?.throwIfAborted();
      const state: GameState = { ...result.state, talk: [...result.state.talk, ...lines] };
      const disk = diskWhileClearing(passMinutes({ level, state: before, minutes }), state);
      const shown = result.events
        .filter((event) => event.type !== "ended")
        .map((event) => (event.type === "screen" && event.command.endsWith(" -delete") ? { ...event, disk: [...disk] } : event));
      const ended = result.events.filter((event) => event.type === "ended");
      return saveAndEnd(state, [...shown, ...lines.map((line) => lineEvent(state, line)), stateEvent(state)], ended);
    },

    async pickUpAgain({ callId }: Pick<CallTurn, "callId">): Promise<Events> {
      const before = await store.load({ callId });
      if (before?.part === 2 && before.outcome === null) return [...lastSaid(before), stateEvent(before)];
      if (before?.outcome !== "second_call") return [];
      const state = startSecondCall({ level, state: before });
      return saveAndSend(state, [...lastSaid(state), stateEvent(state)]);
    },

    hint: (at: CallTurn) => breakSilence(at, giveHint),
    nudge: (at: CallTurn) => breakSilence(at, giveNudge),

    async hangUp({ callId, turn }: CallTurn): Promise<Events> {
      const before = await store.load({ callId });
      if (!before) return [];
      if (before.outcome !== null) return endedAlready(before, before.outcome);
      const { state, events } = hangUp({ level, state: before, turn: Math.max(turn, before.turn + 1) });
      return events.length === 0 ? [] : saveAndEnd(state, [stateEvent(state)], events);
    },

    async rewind({ callId, from }: Rewind): Promise<Events> {
      const saves = await store.history({ callId: from.callId });
      if (!momentsIn(saves).some((moment) => moment.turn === from.turn)) return [];
      const kept = saves.filter((save) => save.turn < from.turn).map((save) => ({ ...save, callId, rewoundFrom: from }));
      for (const save of kept) await store.save(save);
      const state = kept.at(-1);
      if (!state) return [];
      return [stateEvent(state), ...lastSaid(state)];
    },
  };
}

export type Game = ReturnType<typeof createGame>;
