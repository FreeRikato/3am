import { expect } from "vitest";
import { keywordBrain } from "@/game/brain/fake";
import { createCallDesk, type CallOrder } from "@/game/call";
import { pretendServer } from "@/game/server";
import { gameEventSchema, type GameEvent, type GameState, type Language } from "@/game/shapes";
import type { MadeForm } from "@/game/shapes/made";
import { keywordStoryBrain, type StoryBrain } from "@/game/stories/brain";
import type { Story } from "@/game/stories/form";
import { createMemoryStore } from "@/game/store";
import { pretendVoice } from "@/game/voice/fake";
import { level1 } from "@/levels/level-1";

export const HANG_UP = "hang up";
export const MADE_ID = "made-1";
type Review = Extract<GameEvent, { type: "review" }>;
type Ended = Extract<GameEvent, { type: "ended" }>;

export function setUp(story: Story, { storyBrain = keywordStoryBrain, language = "english", made }: { readonly made?: MadeForm; readonly storyBrain?: StoryBrain; readonly language?: Language } = {}) {
  const store = createMemoryStore();
  const desk = createCallDesk({ level: level1, brain: keywordBrain, storyBrain, voice: pretendVoice, server: pretendServer, store, readMade: async (madeId) => (madeId === MADE_ID ? (made ?? null) : null) });
  const latest = async (callId = "call-1"): Promise<GameState> => {
    const state = await store.load({ callId });
    if (!state) throw new Error("No save");
    return state;
  };
  const ask = async (order: CallOrder): Promise<GameEvent[]> => {
    const events = await Array.fromAsync(desk.answer(order));
    for (const event of events) expect(gameEventSchema.parse(event)).toEqual(event);
    return events;
  };
  async function play(orders: readonly string[], callId = "call-1") {
    const events: GameEvent[] = [];
    if (!(await store.load({ callId }))) events.push(...(await ask({ do: "start", callId, language, hints: true, ...(story.id === "made" ? { madeId: MADE_ID } : { levelId: story.id }) })));
    for (const text of orders) {
      if ((await latest(callId)).outcome === "second_call") events.push(...(await ask({ do: "pick_up_again", callId })));
      const state = await latest(callId);
      if (state.outcome !== null) break;
      const turn = state.turn + 1;
      events.push(...(await ask(text === HANG_UP ? { do: "hang_up", callId, turn } : { do: "say", callId, turn, text })));
    }
    const said = events.filter((event) => event.type === "line").map(({ subtitle }) => subtitle);
    const ended = events.filter((event): event is Ended => event.type === "ended");
    const review = events.findLast((event): event is Review => event.type === "review");
    return { events, said, ended, last: ended.at(-1), review, state: await latest(callId) };
  }
  return { store, ask, play, latest };
}
