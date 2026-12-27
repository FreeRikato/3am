import type { GameEvent, GameState, Language, Outcome, Page } from "@/game/shapes";
import { openMicrophone, type Microphone } from "./microphone";
import { askServer, type Ask } from "./server";
import { createSpeaker, type Speaker } from "./sound";

const WAKE_MS = 1500;
const QUIET_BEFORE_SECOND_CALL_MS = 4000;
const QUIET_BEFORE_NUDGE_MS = 10_000;
const QUIET_BEFORE_HINT_MS = 30_000;
const PAUSE_BEFORE_END_MS = 900;
const SHORTEST_SECONDS = 0.35;
const LONGEST_MS = 28_000;

export type Caption = Pick<Extract<GameEvent, { type: "line" }>, "who" | "spokenIn" | "text" | "subtitle"> & { readonly isWaiting: boolean };
export type Screen = { readonly command: string; readonly output: string };
export type Ending = { readonly outcome: Outcome; readonly stars: number; readonly points: number; readonly ringsAgainAtSeconds: number | null };
export type CallReview = Extract<GameEvent, { type: "review" }>;

export type CallView = {
  readonly phase: "asleep" | "waking" | "ringing" | "connecting" | "call" | "quiet" | "ended" | "rewinding";
  readonly status: "yourTurn" | "listening" | "thinking" | "speaking";
  readonly mic: "unasked" | "asking" | "ready" | "refused";
  readonly language: Language;
  readonly hints: boolean;
  readonly part: 1 | 2;
  readonly ringsAtSeconds: number;
  readonly free: boolean;
  readonly canGoFree: boolean;
  readonly problem: string | null;
  readonly heard: string | null;
  readonly caption: Caption | null;
  readonly before: Caption | null;
  readonly screens: readonly Screen[];
  readonly page: Page | null;
  readonly messages: readonly string[];
  readonly front: "desktop" | "terminal" | "browser" | "chat";
  readonly state: GameState | null;
  readonly ending: Ending | null;
  readonly review: CallReview | null;
};

const asleep: CallView = {
  phase: "asleep",
  status: "yourTurn",
  mic: "unasked",
  language: "tamil",
  hints: true,
  part: 1,
  ringsAtSeconds: 0,
  free: false,
  canGoFree: false,
  problem: null,
  heard: null,
  caption: null,
  before: null,
  screens: [],
  page: null,
  messages: [],
  front: "desktop",
  state: null,
  ending: null,
  review: null,
};

type OnScreen = Pick<CallView, "screens" | "page" | "messages" | "front">;
type WaitingLine = Extract<GameEvent, { type: "waiting_lines" }>["lines"][number];
const wait = (milliseconds: number) => new Promise<void>((done) => setTimeout(done, milliseconds));

export function createCallSession() {
  let view = asleep;
  const listeners = new Set<() => void>();
  let audio: AudioContext | null = null;
  let speaker: Speaker | null = null;
  let microphone: Microphone | null = null;
  let stopRinging = () => {};
  let request = new AbortController();
  let current = 0;
  let quietTimer: ReturnType<typeof setTimeout> | undefined;
  let longestTimer: ReturnType<typeof setTimeout> | undefined;
  let waitingLines: readonly WaitingLine[] = [];
  let lastWaiting: WaitingLine | null = null;
  let silence: "none" | "nudged" | "hinted" = "none";
  let releasedAt = 0;
  let closing: { readonly ending: Ending; readonly review: CallReview | null } | null = null;
  let onScreen = new Map<number, OnScreen>();

  function show(change: Partial<CallView>) {
    view = { ...view, ...change };
    for (const listener of listeners) listener();
  }

  function cancelAll(): number {
    current += 1;
    closing = null;
    request.abort();
    request = new AbortController();
    clearTimeout(quietTimer);
    clearTimeout(longestTimer);
    speaker?.stop();
    stopRinging();
    stopRinging = () => {};
    return current;
  }

  function measure(name: "first sound" | "real answer") {
    if (releasedAt > 0) performance.measure(name, { start: releasedAt, end: performance.now() });
  }

  function yourTurn() {
    show({ status: "yourTurn" });
    clearTimeout(quietTimer);
    if (!view.caption || view.problem || view.state?.pendingYes.length !== 0) return;
    if (silence === "none") quietTimer = setTimeout(() => void sendTurn("nudge"), QUIET_BEFORE_NUDGE_MS);
    if (silence === "nudged" && view.hints) quietTimer = setTimeout(() => void sendTurn("hint"), QUIET_BEFORE_HINT_MS - QUIET_BEFORE_NUDGE_MS);
  }

  function startRinging(part: 1 | 2, ringsAtSeconds = 0) {
    show({ phase: "ringing", part, ringsAtSeconds, caption: null, before: null, heard: null, problem: null, ending: null });
    stopRinging = speaker?.ring() ?? (() => {});
  }

  async function openMic() {
    if (!audio || view.mic === "ready" || view.mic === "asking") return;
    show({ mic: "asking" });
    try {
      microphone = await openMicrophone(audio);
      if (view.phase === "ended") closeMic();
      else show({ mic: "ready" });
    } catch {
      show({ mic: "refused" });
    }
  }

  function closeMic() {
    microphone?.close();
    microphone = null;
    show({ mic: "unasked" });
  }

  function showScreen({ command, output, page }: Extract<GameEvent, { type: "screen" }>) {
    if (page?.page === "chat") show({ messages: [...view.messages, page.text], front: "chat" });
    else if (page) show({ page, front: "browser" });
    else show({ screens: [...view.screens, { command, output }], front: "terminal" });
  }

  function showState(state: GameState) {
    if (view.phase === "rewinding") {
      onScreen = new Map([...onScreen].filter(([turn]) => turn <= state.turn));
      show({ heard: null, ...onScreen.get(state.turn) });
    }
    const { screens, page, messages, front } = view;
    onScreen.set(state.turn, { screens, page, messages, front });
    show({ state });
  }

  function sayWaitingLine(): Promise<void> {
    const asker = view.caption?.text.endsWith("?") ? view.caption.who : "selvam";
    const choices = waitingLines.filter((line) => line.who === asker && line !== lastWaiting);
    const line = choices[Math.floor(Math.random() * choices.length)];
    if (!line) return Promise.resolve();
    lastWaiting = line;
    show({ before: null, caption: { who: line.who, spokenIn: line.spokenIn, text: line.text, subtitle: line.subtitle, isWaiting: true } });
    if (!line.sound || !speaker) return Promise.resolve();
    return speaker.play(line.sound, () => measure("first sound")).catch(() => {});
  }

  async function follow(ask: Ask, waiting: Promise<void> = Promise.resolve()): Promise<void> {
    const mine = current;
    const isLate = () => mine !== current;
    let ending: Ending | null = null;
    let review: CallReview | null = null;
    let answered = false;
    let hasSpoken = false;
    try {
      for await (const event of askServer(ask, request.signal)) {
        if (isLate()) return;
        switch (event.type) {
          case "waiting_lines":
            waitingLines = event.lines;
            break;
          case "heard":
            show({ heard: event.text });
            break;
          case "screen":
            showScreen(event);
            break;
          case "line":
            answered = true;
            await waiting;
            if (isLate()) return;
            stopRinging();
            if (view.phase === "rewinding") void openMic();
            show({
              phase: "call",
              before: hasSpoken ? view.caption : null,
              caption: { who: event.who, spokenIn: event.spokenIn, text: event.text, subtitle: event.subtitle, isWaiting: false },
            });
            hasSpoken = true;
            break;
          case "state":
            showState(event.state);
            break;
          case "voice":
            show({ status: "speaking" });
            await speaker?.play(event, () => measure("real answer")).catch(() => {
              show({ problem: "The voice could not play. Read the line and keep going." });
            });
            if (isLate()) return;
            break;
          case "review":
            review = event;
            break;
          case "ended":
            ending = event;
            closing = { ending, review };
            break;
          case "error":
            answered = true;
            show({
              problem: event.message,
              free: view.free || event.problem === "no_key",
              canGoFree: event.problem === "cap" || event.problem === "key" || event.problem === "down",
            });
            break;
        }
      }
      if (!answered && !ending && ask.do !== "hint" && ask.do !== "nudge") show({ problem: "The line broke up. Say that again, or type it." });
    } catch {
      if (isLate()) return;
      show({ problem: "Can't reach the game. Check that it is still running, then try again." });
    }
    if (view.phase === "connecting") {
      stopRinging();
      show({ phase: "ringing" });
      return;
    }
    if (view.phase === "rewinding") return show({ phase: "ended" });
    if (ending) return finish(ending, review);
    if (view.caption?.isWaiting) show({ caption: null });
    yourTurn();
  }

  async function finish(ending: Ending, review: CallReview | null) {
    closing = null;
    const mine = current;
    await wait(PAUSE_BEFORE_END_MS);
    if (mine !== current) return;
    if (ending.outcome !== "second_call") {
      cancelAll();
      closeMic();
      show({ phase: "ended", ending, review });
      return;
    }
    show({ phase: "quiet" });
    await wait(QUIET_BEFORE_SECOND_CALL_MS);
    if (mine === current) startRinging(2, ending.ringsAgainAtSeconds ?? 0);
  }

  async function sendTurn(what: "hint" | "nudge" | { readonly text: string } | { readonly wav: Uint8Array<ArrayBuffer> }) {
    if (!view.state) return;
    const { callId, turn } = view.state;
    const next = { callId, turn: turn + 1 };
    cancelAll();
    if (what === "hint" || what === "nudge") {
      silence = what === "hint" ? "hinted" : "nudged";
      releasedAt = 0;
      return follow({ do: what, ...next, free: view.free });
    }
    silence = "none";
    releasedAt = performance.now();
    show({ status: "thinking", problem: null, canGoFree: false, heard: null });
    const waiting = sayWaitingLine();
    if ("text" in what) return follow({ do: "say", ...next, text: what.text, free: view.free }, waiting);
    return follow({ do: "speak", ...next, wav: what.wav }, waiting);
  }

  function cutToEnding(): boolean {
    const last = closing;
    if (!last) return false;
    cancelAll();
    void finish(last.ending, last.review);
    return true;
  }

  const canTalk = () => view.phase === "call" && (view.status === "yourTurn" || view.status === "speaking");

  const actions = {
    choose(change: Partial<Pick<CallView, "language" | "hints">>) {
      show(change);
    },

    async wake() {
      if (view.phase !== "asleep") return;
      audio = new AudioContext();
      speaker = createSpeaker(audio);
      show({ phase: "waking" });
      const mine = current;
      await wait(WAKE_MS);
      if (mine === current) startRinging(1);
    },

    async pickUp() {
      if (view.phase !== "ringing") return;
      show({ phase: "connecting", problem: null });
      void openMic();
      const { language, hints, state, free, part } = view;
      releasedAt = 0;
      silence = "none";
      if (part === 2 && state) return follow({ do: "pick_up_again", callId: state.callId, free });
      onScreen.clear();
      show({ screens: [], page: null, messages: [], front: "desktop", free: false, state: null });
      return follow({ do: "start", language, hints });
    },

    startTalking() {
      if (canTalk() && cutToEnding()) return;
      if (view.mic === "refused") void openMic();
      if (!canTalk() || !microphone || view.free) return;
      cancelAll();
      microphone.start();
      longestTimer = setTimeout(() => actions.stopTalking(), LONGEST_MS);
      show({ status: "listening", problem: null });
    },

    stopTalking() {
      if (view.status !== "listening" || !microphone) return;
      clearTimeout(longestTimer);
      const { wav, seconds } = microphone.stop();
      if (seconds < SHORTEST_SECONDS) {
        show({ problem: "That was too short. Hold the button while you talk." });
        return yourTurn();
      }
      void sendTurn({ wav });
    },

    type(text: string) {
      if (canTalk() && !cutToEnding()) void sendTurn({ text });
    },

    stillHere() {
      clearTimeout(quietTimer);
    },

    goFree() {
      show({ free: true, canGoFree: false, problem: "Playing without Sarvam. Type simple English orders, such as: how full is the disk?" });
    },

    async hangUp() {
      const { state, phase } = view;
      if (phase !== "call" || cutToEnding()) return;
      cancelAll();
      closeMic();
      show({ phase: "ended", status: "yourTurn", ending: null, review: null });
      if (state) await follow({ do: "hang_up", callId: state.callId, turn: state.turn + 1 });
    },

    rewind(turn: number) {
      const { phase, review, free } = view;
      if (phase !== "ended" || !review) return;
      cancelAll();
      releasedAt = 0;
      silence = "none";
      show({ phase: "rewinding", problem: null });
      void follow({ do: "rewind", from: { callId: review.callId, turn }, free });
    },

    playAgain() {
      const { language, hints } = view;
      cancelAll();
      show({ ...asleep, language, hints });
      startRinging(1);
    },

    leave() {
      cancelAll();
      closeMic();
    },
  };

  return {
    ...actions,
    getView: () => view,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export const firstView = (): CallView => asleep;
export type CallSession = ReturnType<typeof createCallSession>;
