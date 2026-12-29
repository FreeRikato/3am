import "server-only";
import type { Brain } from "@/game/brain";
import { CALLS_PER_PERSON } from "@/game/online/limits";
import { createGame } from "@/game/play";
import { SarvamProblem } from "@/game/sarvam/client";
import type { PretendServer } from "@/game/server";
import type { GameEvent, GameState, Language, LevelFacts, LevelId, Problem, TeamNames } from "@/game/shapes";
import { withOurNames, withTheirNames } from "@/game/shapes/names";
import type { MadeForm } from "@/game/shapes/made";
import { isMainLanguage } from "@/game/shapes/talk";
import type { Store } from "@/game/store";
import { keywordStoryBrain, type StoryBrain } from "@/game/stories/brain";
import { createStoryGame } from "@/game/stories/play";
import { waitingLinesIn, type Voice } from "@/game/voice";
import { readNote } from "@/game/voice/notes";
import { readWav } from "@/game/voice/wav";
import { storyIn } from "@/levels/stories";

const LONGEST_SECONDS = 29;
const QUIETEST = 0.006;

type InCall = { readonly callId: string; readonly turn: number };
export type CallOrder =
  | { readonly do: "start"; readonly callId: string; readonly language: Language; readonly hints: boolean; readonly names?: TeamNames; readonly levelId?: LevelId; readonly madeId?: string }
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
  no_level: "That level is gone. Pick another one.",
  no_save: "That moment is gone. You can still play again.",
  busy: "The line is busy. Try again in a minute.",
  no_calls: `You have used your ${CALLS_PER_PERSON} free calls for today. ${FREE_WAY}`,
  day_over: `Today's free calls are all used up. New ones open at midnight, India time. ${FREE_WAY}`,
  call_limit: `This call has used all its free turns. ${FREE_WAY}`,
};

type Speaking = Pick<GameState, "language" | "names">;
const NOT_ENGLISH = /[^\P{L}\p{Script=Latin}]/u;

function renamed(event: GameEvent, names: TeamNames | undefined): GameEvent {
  if (!names) return event;
  const call = (text: string) => withTheirNames(names, text);
  if (event.type === "line") return { ...event, text: call(event.text), subtitle: call(event.subtitle) };
  if (event.type !== "review") return event;
  const { whatBroke, didWell, missed, nextTime } = event.report;
  return { ...event, report: { ...event.report, whatBroke: call(whatBroke), didWell: call(didWell), missed: call(missed), nextTime: call(nextTime) } };
}

type DeskParts = {
  readonly level: LevelFacts;
  readonly brain: Brain;
  readonly storyBrain?: StoryBrain;
  readonly voice: Voice;
  readonly server: PretendServer;
  readonly store: Store;
  readonly readMade?: (madeId: string) => Promise<MadeForm | null>;
  readonly notice?: Problem;
};

export function createCallDesk({ level, brain, storyBrain = keywordStoryBrain, voice, server, store, readMade, notice }: DeskParts) {
  const firstLevel = createGame({ level, brain, server, store });
  const gameFor = (state: Pick<GameState, "levelId" | "made">) => {
    const story = storyIn(state);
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
    said: readonly GameEvent[],
    { language, names }: Speaking,
    order: CallOrder,
    signal?: AbortSignal,
  ): AsyncGenerator<GameEvent, void> {
    const events = said.map((event) => renamed(event, names));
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
    state: GameState,
    signal?: AbortSignal,
  ): AsyncGenerator<GameEvent, void> {
    const { language, names } = state;
    let heard = "";
    if (order.do === "say") heard = order.text;
    else {
      const wav = readWav(order.audio);
      if (!wav || wav.loudness < QUIETEST) return yield problemEvent(order, "unheard");
      if (wav.seconds > LONGEST_SECONDS) return yield problemEvent(order, "too_long");
      heard = await voice.hear({ audio: order.audio, seconds: wav.seconds, language, names: names && Object.values(names), pretendText: order.pretendText, signal });
      if (heard === "") return yield problemEvent(order, "unheard");
    }
    const { callId, turn } = order;
    yield { version: 3, callId, turn, type: "heard", text: heard } satisfies GameEvent;
    const ours = names ? withOurNames(names, heard) : heard;
    const meant = isMainLanguage(language) || !NOT_ENGLISH.test(ours) ? ours : await brain.inEnglish({ heard: ours, language, asked: state.talk.at(-1)?.subtitle ?? "", signal });
    const events = await gameFor(state).say({ callId, turn, heard: meant, signal });
    yield* withVoice(events.filter((event) => event.type !== "heard"), state, order, signal);
  }

  async function* route(order: CallOrder, signal?: AbortSignal): AsyncGenerator<GameEvent> {
    if (order.do === "start") {
      const { callId, hints, names, levelId = level.id, madeId } = order;
      const made = madeId === undefined ? undefined : await readMade?.(madeId);
      if (madeId !== undefined && !made) return yield problemEvent(order, "no_level");
      const language = made?.language ?? order.language;
      const lines = waitingLinesIn(language).map((line) => ({ ...line, sound: voice.saved({ who: line.who, text: line.text, language }) }));
      yield { version: 3, callId, turn: 0, type: "waiting_lines", lines };
      if (notice) yield problemEvent(order, notice);
      return yield* withVoice(await gameFor(made ? { levelId, made } : { levelId }).start({ callId, language, hints, names, ...(made ? { made } : {}) }), { language, names }, order, signal);
    }
    if (order.do === "rewind") {
      const from = await store.load({ callId: order.from.callId });
      const events = await gameFor(from ?? { levelId: level.id }).rewind(order);
      const saved = await store.load({ callId: order.callId });
      if (!saved) return yield problemEvent(order, "no_save");
      return yield* withVoice(events, saved, order, signal);
    }
    const state = await store.load({ callId: order.callId });
    if (!state) return yield problemEvent(order, "call_lost");
    const game = gameFor(state);
    switch (order.do) {
      case "say":
      case "speak":
        if (order.turn <= state.turn || state.outcome !== null) return;
        return yield* hearAndSay(order, state, signal);
      case "hint":
        return yield* withVoice(await game.hint(order), state, order, signal);
      case "nudge":
        return yield* withVoice(await game.nudge(order), state, order, signal);
      case "pick_up_again":
        return yield* withVoice(await game.pickUpAgain(order), state, order, signal);
      case "hang_up":
        return yield* (await game.hangUp(order)).map((event) => renamed(event, state.names));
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
