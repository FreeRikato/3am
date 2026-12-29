import "server-only";
import type { Brain } from "@/game/brain";
import { CALLS_PER_PERSON } from "@/game/online/limits";
import { createGame } from "@/game/play";
import { SarvamProblem } from "@/game/sarvam/client";
import type { PretendServer } from "@/game/server";
import type { GameEvent, GameState, Language, LevelFacts, LevelId, Problem } from "@/game/shapes";
import type { Store } from "@/game/store";
import { keywordStoryBrain, type StoryBrain } from "@/game/stories/brain";
import { createStoryGame } from "@/game/stories/play";
import { waitingLinesIn, type Voice } from "@/game/voice";
import { readNote } from "@/game/voice/notes";
import { readWav } from "@/game/voice/wav";
import { storyFor } from "@/levels/stories";

const LONGEST_SECONDS = 29;
const QUIETEST = 0.006;

type InCall = { readonly callId: string; readonly turn: number };
export type CallOrder =
  | { readonly do: "start"; readonly callId: string; readonly language: Language; readonly hints: boolean; readonly levelId?: LevelId }
  | ({ readonly do: "say"; readonly text: string } & InCall)
  | ({ readonly do: "speak"; readonly audio: Uint8Array<ArrayBuffer>; readonly pretendText?: string } & InCall)
  | ({ readonly do: "hint" | "nudge" } & InCall)
  | ({ readonly do: "hang_up" } & InCall)
  | { readonly do: "pick_up_again"; readonly callId: string }
  | { readonly do: "rewind"; readonly callId: string; readonly from: InCall };

const FREE_WAY = "You can still type simple English orders.";
const messages: Record<Problem, string> = {
  no_key: `There is no Sarvam key on this machine, so nobody can hear you or speak. ${FREE_WAY}`,
  key: `Sarvam did not accept the key. ${FREE_WAY}`,
  cap: `The money set aside for Sarvam is used up. ${FREE_WAY}`,
  down: "Sarvam is not answering. Try again in a moment, or type a simple English order.",
  answer: "The line broke up. Say that again, or type it.",
  unheard: "No words came through. Hold the button and say it again.",
  too_long: "That was too long. Keep it under half a minute.",
  no_voice: "The voice did not come through. Read the line and keep going.",
  call_lost: "The call dropped. Hang up and start again.",
  no_save: "That moment is gone. You can still play again.",
  busy: "The line is busy. Try again in a minute.",
  no_calls: `You have used your ${CALLS_PER_PERSON} free calls for today. ${FREE_WAY}`,
  day_over: `Today's free calls are all used up. New ones open at midnight, India time. ${FREE_WAY}`,
  call_limit: `This call has used all its free turns. ${FREE_WAY}`,
};

type DeskParts = {
  readonly level: LevelFacts;
  readonly brain: Brain;
  readonly storyBrain?: StoryBrain;
  readonly voice: Voice;
  readonly server: PretendServer;
  readonly store: Store;
  readonly notice?: Problem;
};

export function createCallDesk({ level, brain, storyBrain = keywordStoryBrain, voice, server, store, notice }: DeskParts) {
  const firstLevel = createGame({ level, brain, server, store });
  const gameFor = (levelId: string) => {
    const story = storyFor(levelId);
    return story ? createStoryGame({ story, brain: storyBrain, store }) : firstLevel;
  };

  const problemEvent = (order: CallOrder, problem: Problem): GameEvent => ({
    version: 3,
    callId: order.callId,
    turn: "turn" in order ? order.turn : 0,
    type: "error",
    problem,
    message: messages[problem],
  });

  async function* withVoice(
    events: readonly GameEvent[],
    language: Language,
    order: CallOrder,
    signal?: AbortSignal,
  ): AsyncGenerator<GameEvent, void> {
    const lines = events.filter((event) => event.type === "line");
    const sounds = lines.map(({ who, spokenIn, text }) =>
      (who === "customer" ? readNote(spokenIn) : voice.speak({ who, text, language, signal })).catch((error: unknown) => {
        if (signal?.aborted) return null;
        return error instanceof SarvamProblem && error.kind === "cap" ? ("cap" as const) : ("no_voice" as const);
      }),
    );
    const [first] = lines;
    yield* events.filter((event) => event.type !== "line" || event === first);
    for (const [index, line] of lines.entries()) {
      if (line !== first) yield line;
      const sound = await sounds[index];
      if (signal?.aborted) return;
      if (typeof sound === "string") yield problemEvent(order, sound);
      else if (sound) yield { version: 3, callId: line.callId, turn: line.turn, type: "voice", ...sound } satisfies GameEvent;
    }
  }

  async function* hearAndSay(
    order: Extract<CallOrder, { do: "say" | "speak" }>,
    { language, levelId }: Pick<GameState, "language" | "levelId">,
    signal?: AbortSignal,
  ): AsyncGenerator<GameEvent, void> {
    let heard = "";
    if (order.do === "say") heard = order.text;
    else {
      const wav = readWav(order.audio);
      if (!wav || wav.loudness < QUIETEST) return yield problemEvent(order, "unheard");
      if (wav.seconds > LONGEST_SECONDS) return yield problemEvent(order, "too_long");
      heard = await voice.hear({ audio: order.audio, seconds: wav.seconds, language, pretendText: order.pretendText, signal });
      if (heard === "") return yield problemEvent(order, "unheard");
    }
    const { callId, turn } = order;
    yield { version: 3, callId, turn, type: "heard", text: heard } satisfies GameEvent;
    const events = await gameFor(levelId).say({ callId, turn, heard, signal });
    yield* withVoice(events.filter((event) => event.type !== "heard"), language, order, signal);
  }

  async function* route(order: CallOrder, signal?: AbortSignal): AsyncGenerator<GameEvent> {
    if (order.do === "start") {
      const { callId, language, hints, levelId = level.id } = order;
      const lines = waitingLinesIn(language).map((line) => ({ ...line, sound: voice.saved({ who: line.who, text: line.text, language }) }));
      yield { version: 3, callId, turn: 0, type: "waiting_lines", lines };
      if (notice) yield problemEvent(order, notice);
      return yield* withVoice(await gameFor(levelId).start({ callId, language, hints }), language, order, signal);
    }
    if (order.do === "rewind") {
      const from = await store.load({ callId: order.from.callId });
      const events = await gameFor(from?.levelId ?? level.id).rewind(order);
      const saved = await store.load({ callId: order.callId });
      if (!saved) return yield problemEvent(order, "no_save");
      return yield* withVoice(events, saved.language, order, signal);
    }
    const state = await store.load({ callId: order.callId });
    if (!state) return yield problemEvent(order, "call_lost");
    const game = gameFor(state.levelId);
    switch (order.do) {
      case "say":
      case "speak":
        if (order.turn <= state.turn || state.outcome !== null) return;
        return yield* hearAndSay(order, state, signal);
      case "hint":
        return yield* withVoice(await game.hint(order), state.language, order, signal);
      case "nudge":
        return yield* withVoice(await game.nudge(order), state.language, order, signal);
      case "pick_up_again":
        return yield* withVoice(await game.pickUpAgain(order), state.language, order, signal);
      case "hang_up":
        return yield* await game.hangUp(order);
    }
  }

  return {
    refuse: problemEvent,
    async *answer(order: CallOrder, signal?: AbortSignal): AsyncGenerator<GameEvent> {
      try {
        yield* route(order, signal);
      } catch (error: unknown) {
        if (signal?.aborted) return;
        if (!(error instanceof SarvamProblem)) throw error;
        yield problemEvent(order, error.kind);
      }
    },
  };
}

export type CallDesk = ReturnType<typeof createCallDesk>;
