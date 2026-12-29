import "server-only";
import type { Game } from "@/game/play";
import { momentsIn } from "@/game/rules/review";
import { sinceThePlayer } from "@/game/rules/talk";
import { MOST_SPEAKERS } from "@/game/rules/team";
import type { Said } from "@/game/rules/types";
import type { GameEvent, GameState } from "@/game/shapes";
import type { Store } from "@/game/store";
import type { StoryBrain } from "./brain";
import type { Story } from "./form";
import { reviewStory } from "./review";
import { endedEvent, eventFor, giveStoryHint, giveStoryNudge, hangUpStory, startSecondCall, startStory, takeStoryTurn, type StoryTurn } from "./turn";

type StoryParts = { readonly story: Story; readonly brain: StoryBrain; readonly store: Store };
type Events = readonly GameEvent[];

const lineEvent = (state: GameState, line: Said): GameEvent => eventFor(state, { type: "line", ...line });
const stateEvent = (state: GameState): GameEvent => eventFor(state, { type: "state", state });

const lastSaid = (state: GameState): Events =>
  sinceThePlayer(state)
    .slice(-MOST_SPEAKERS)
    .flatMap(({ who, spokenIn, text, subtitle }) => (who === "player" || !spokenIn || !subtitle ? [] : [lineEvent(state, { who, spokenIn, text, subtitle })]));

export function createStoryGame({ story, brain, store }: StoryParts): Game {
  const reviewEvent = async (state: GameState): Promise<GameEvent> =>
    eventFor(state, { type: "review", ...reviewStory({ story, state, saves: await store.history({ callId: state.callId }) }) });

  async function saveAndSend(state: GameState, events: Events): Promise<Events> {
    return (await store.save(state)).success ? events : [];
  }

  async function finishTurn({ state: next, events, lines }: StoryTurn): Promise<Events> {
    const state: GameState = { ...next, talk: [...next.talk, ...lines] };
    const ended = events.filter((event) => event.type === "ended");
    const shown = events.filter((event) => event.type !== "ended");
    const sent = await saveAndSend(state, [...shown, ...lines.map((line) => lineEvent(state, line)), stateEvent(state)]);
    if (sent.length === 0 || state.outcome === null || state.outcome === "second_call") return sent.length === 0 ? [] : [...sent, ...ended];
    return [...sent, await reviewEvent(state), ...ended];
  }

  async function breakSilence({ callId, turn }: { readonly callId: string; readonly turn: number }, speak: typeof giveStoryHint): Promise<Events> {
    const state = await store.load({ callId });
    if (!state) return [];
    const spoken = speak({ story, state, turn });
    return spoken.lines.length === 0 ? [] : finishTurn(spoken);
  }

  return {
    async start({ callId, language, hints = true, ...alsoSaved }) {
      const state: GameState = { ...startStory({ story, callId, language, hints }), ...alsoSaved };
      return saveAndSend(state, [...lastSaid(state), stateEvent(state)]);
    },

    async say({ callId, turn, heard, signal }) {
      const state = await store.load({ callId });
      if (!state || turn <= state.turn || state.outcome !== null) return [];
      const choices = await brain.choose({ story, state, heard, signal });
      signal?.throwIfAborted();
      return finishTurn(takeStoryTurn({ story, state, turn, heard, choices }));
    },

    async pickUpAgain({ callId }) {
      const before = await store.load({ callId });
      if (before?.part === 2 && before.outcome === null) return [...lastSaid(before), stateEvent(before)];
      if (before?.outcome !== "second_call") return [];
      const state = startSecondCall({ story, state: before });
      return saveAndSend(state, [...lastSaid(state), stateEvent(state)]);
    },

    hint: (at) => breakSilence(at, giveStoryHint),
    nudge: (at) => breakSilence(at, giveStoryNudge),

    async hangUp({ callId, turn }) {
      const state = await store.load({ callId });
      if (!state) return [];
      if (state.outcome === "second_call") return [stateEvent(state), endedEvent({ story, state }, state.outcome)];
      if (state.outcome !== null) return [await reviewEvent(state), stateEvent(state), endedEvent({ story, state }, state.outcome)];
      return finishTurn(hangUpStory({ story, state, turn: Math.max(turn, state.turn + 1) }));
    },

    async rewind({ callId, from }) {
      const saves = await store.history({ callId: from.callId });
      if (!momentsIn(saves).some((moment) => moment.turn === from.turn)) return [];
      const kept = saves.filter((save) => save.turn < from.turn).map((save) => ({ ...save, callId, rewoundFrom: from }));
      for (const save of kept) await store.save(save);
      const state = kept.at(-1);
      return state ? [stateEvent(state), ...lastSaid(state)] : [];
    },
  };
}
