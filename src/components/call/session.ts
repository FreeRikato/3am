import { isFull } from "@/game/rules/disk";
import { MOST_SPEAKERS } from "@/game/rules/team";
import { sinceThePlayer } from "@/game/rules/talk";
import { graphsPage } from "@/game/server/files";
import { OUR_NAMES, type GameEvent, type GameState, type Language, type Outcome, type Page, type Problem, type TeamNames, type Teammate } from "@/game/shapes";
import { appOf, isRestart, planHands, restingHands, type Hands, type Move, type Plan, type Screen, type ScreenEvent, type Spot } from "./hands";
import { openMicrophone, type Microphone } from "./microphone";
import { PACE, pick } from "./pace";
import { randomFrom, seedOf } from "./random";
import { readAhead } from "./read-ahead";
import { askServer, type Ask } from "./server";
import { askForLevel } from "./made-server";
import { keepSettings, keptSettings, OUR_SETTINGS } from "./kept-settings";
import { createSpeaker, type Speaker, type Tap } from "./sound";

const WAKE_MS = 1250;
const LONGEST_LID_MS = 2900;
const LONGEST_LANDING_MS = 1500;
const QUIET_BEFORE_SECOND_CALL_MS = 4000;
const QUIET_BEFORE_NUDGE_MS = 10_000;
const QUIET_BEFORE_HINT_MS = 30_000;
const PAUSE_BEFORE_END_MS = 900;
const SHORTEST_SECONDS = 0.35;
const LONGEST_MS = 28_000;
const TYPED_ONLY: ReadonlySet<Problem> = new Set(["no_key", "no_calls", "day_over", "call_limit"]);

export type Caption = Pick<Extract<GameEvent, { type: "line" }>, "who" | "spokenIn" | "text" | "subtitle"> & { readonly isWaiting: boolean };
export type Ending = { readonly outcome: Outcome; readonly stars: number; readonly points: number; readonly ringsAgainAtSeconds: number | null };
export type CallReview = Extract<GameEvent, { type: "review" }>;

export type CallView = {
  readonly phase: "asleep" | "waking" | "ringing" | "connecting" | "call" | "quiet" | "ended" | "rewinding";
  readonly status: "yourTurn" | "listening" | "thinking" | "speaking";
  readonly mic: "unasked" | "asking" | "ready" | "refused";
  readonly language: Language;
  readonly names: TeamNames;
  readonly hints: boolean;
  readonly levelId: string | undefined;
  readonly madeId: string | null;
  readonly making: boolean;
  readonly note: string | null;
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
  readonly hands: Hands;
  readonly teammateWaiting: Teammate | null;
  readonly state: GameState | null;
  readonly ending: Ending | null;
  readonly review: CallReview | null;
};

const asleep: CallView = {
  phase: "asleep",
  status: "yourTurn",
  mic: "unasked",
  ...OUR_SETTINGS,
  levelId: undefined,
  madeId: null,
  making: false,
  note: null,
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
  hands: restingHands,
  teammateWaiting: null,
  state: null,
  ending: null,
  review: null,
};

type OnScreen = Pick<CallView, "screens" | "page" | "messages" | "front">;
type WaitingLine = Extract<GameEvent, { type: "waiting_lines" }>["lines"][number];
const wait = (milliseconds: number) => new Promise<void>((done) => setTimeout(done, milliseconds));
const waitUntil = (at: number) => (at > performance.now() ? wait(at - performance.now()) : Promise.resolve());
const LATE_MS = 80;
const DRIFT_PX = 46;
const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const diskLine = (percents: readonly number[]) => `disk ${percents.map((percent) => `${percent}%`).join(" → ")}`;

export function createCallSession(startsAt: string) {
  let view = asleep;
  const listeners = new Set<() => void>();
  let audio: AudioContext | null = null;
  let speaker: Speaker | null = null;
  let microphone: Microphone | null = null;
  let stopRinging = () => {};
  let request = new AbortController();
  let makeRequest = new AbortController();
  let current = 0;
  let quietTimer: ReturnType<typeof setTimeout> | undefined;
  let longestTimer: ReturnType<typeof setTimeout> | undefined;
  let waitingLines: readonly WaitingLine[] = [];
  let lastWaiting: WaitingLine | null = null;
  let silence: "none" | "nudged" | "hinted" = "none";
  let releasedAt = 0;
  let micAsk = 0;
  let lastSent = { callId: "", turn: 0 };
  let closing: { readonly ending: Ending; readonly review: CallReview | null } | null = null;
  let onScreen = new Map<number, OnScreen>();
  let unplayed: { readonly screens: readonly ScreenEvent[]; readonly state: GameState | null } = { screens: [], state: null };
  let murmur = Promise.resolve();
  let teamLinesSaid = new Set<WaitingLine>();
  let random = randomFrom(1);
  let movedAt = 0;
  let lidIsOpen = () => {};
  let deskHasLanded = () => {};
  let lidOpens: Promise<unknown> = Promise.resolve();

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
    murmur = Promise.resolve();
    jumpToTheEnd();
    return current;
  }

  function jumpToTheEnd() {
    for (const event of unplayed.screens) showScreen(event);
    showUnplayedState();
    show({ teammateWaiting: null, hands: { ...view.hands, typing: null }, ...(view.caption?.isWaiting ? { caption: null } : {}) });
  }

  function showUnplayedState() {
    const { state } = unplayed;
    unplayed = { screens: [], state: null };
    if (state) showState(state);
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
    const mine = ++micAsk;
    try {
      const opened = await openMicrophone(audio);
      if (mine !== micAsk) return opened.close();
      microphone = opened;
      show({ mic: "ready" });
    } catch {
      if (mine === micAsk) show({ mic: "refused" });
    }
  }

  function closeMic() {
    micAsk += 1;
    microphone?.close();
    microphone = null;
    show({ mic: "unasked" });
  }

  const finished = () => view.screens.filter((screen) => !screen.isRunning);

  function showScreen({ command, output, page, disk = [] }: ScreenEvent) {
    unplayed = { ...unplayed, screens: unplayed.screens.slice(1) };
    if (page?.page === "chat") return show({ messages: [...view.messages, page.text], front: "chat" });
    if (page) return show({ page, front: "browser" });
    const shown = disk.length > 1 ? `${diskLine(disk)}\n${output}` : output;
    show({ screens: [...finished(), { command, output: shown }], front: "terminal" });
  }

  function dropDisk({ command, disk = [] }: ScreenEvent, count: number) {
    if (disk.length < 2) return;
    show({ screens: [...finished(), { command, output: diskLine(disk.slice(0, count)), isRunning: true }] });
    const { state } = unplayed;
    const diskPercent = disk[count - 1];
    if (view.page?.page !== "graphs" || !state || diskPercent === undefined) return;
    const graph = graphsPage({ level: { startsAt }, state });
    show({ page: { ...graph, diskPercent, points: graph.points.map((point, index) => (index === graph.points.length - 1 ? { ...point, diskPercent } : point)) } });
  }

  function point(spot: Spot, drift: Hands["pointer"]["drift"], travelMs: number) {
    show({ hands: { ...view.hands, pointer: { spot, drift, travelMs } } });
  }

  function makeMove(move: Move, screens: readonly ScreenEvent[], isLateBeat: boolean) {
    movedAt = performance.now();
    const tap = (kind: Tap) => {
      if (!isLateBeat) speaker?.tap(kind, random());
    };
    if (move.do === "point") return point(move.spot, [0, 0], move.travelMs);
    if (move.do === "click") {
      tap("click");
      const { spot } = move;
      if (spot === "terminal" || spot === "browser" || spot === "chat") show({ front: spot });
      return;
    }
    if (move.do === "type") {
      tap(move.text.endsWith(" ") ? "space" : "key");
      return show({ front: move.into, hands: { ...view.hands, typing: { into: move.into, text: move.text } } });
    }
    const event = screens[move.job];
    if (!event) return;
    if (move.do === "disk") return dropDisk(event, move.shown);
    if (move.do === "result") {
      showScreen(event);
      return show({ hands: { ...view.hands, typing: null } });
    }
    tap("enter");
    if (appOf(event) !== "terminal") return;
    show({ screens: [...finished(), { command: event.command, output: "", isRunning: true }], hands: { ...view.hands, typing: null } });
    if (isRestart(event)) sayNext(linesWhen("restarting"));
  }

  async function moveHands({ beats, doneAt }: Plan, screens: readonly ScreenEvent[], isLate: () => boolean) {
    for (const { at, move } of beats) {
      await waitUntil(releasedAt + at);
      if (isLate()) return;
      makeMove(move, screens, performance.now() - releasedAt - at > LATE_MS);
    }
    await waitUntil(releasedAt + doneAt);
  }

  async function keepHandsAlive(isOver: () => boolean) {
    if (isStill()) return;
    await waitUntil(releasedAt + pick(random, PACE.handsStart));
    if (isOver()) return;
    if (movedAt < releasedAt) drift(random() < 0.5 ? "dock" : view.hands.pointer.spot);
    while (!isOver()) {
      const movedBefore = movedAt;
      await waitUntil(movedAt + pick(random, PACE.pointerDrifts));
      if (isOver()) return;
      if (view.status === "speaking" && speaker?.isPlaying()) movedAt = performance.now();
      else if (movedAt === movedBefore) drift(view.hands.pointer.spot);
    }
  }

  function drift(spot: Spot) {
    movedAt = performance.now();
    const aside = () => (random() - 0.5) * 2 * DRIFT_PX;
    point(spot, [aside(), aside() / 2], pick(random, PACE.driftTravel));
  }

  function showState(state: GameState) {
    if (view.phase === "rewinding") {
      onScreen = new Map([...onScreen].filter(([turn]) => turn <= state.turn));
      show({ heard: null, ...onScreen.get(state.turn) });
    }
    if (view.page?.page === "graphs") show({ page: graphsPage({ level: { startsAt }, state }) });
    const { screens, page, messages, front } = view;
    onScreen.set(state.turn, { screens, page, messages, front });
    show({ state });
  }

  const linesWhen = (when: WaitingLine["when"]) => waitingLines.filter((line) => line.when === when);

  function sayNext(lines: readonly WaitingLine[]) {
    const line = lines[Math.floor(random() * lines.length)];
    if (!line?.sound || !view.caption?.isWaiting) return;
    const mine = current;
    murmur = murmur.then(() => (mine === current ? sayWaiting(line) : undefined));
  }

  async function sayTeamLine(state: GameState, screens: readonly ScreenEvent[], { beats, doneAt }: Plan, isLate: () => boolean) {
    const speakers = new Set(sinceThePlayer(state).map(({ who }) => who));
    const mayJoin = ({ who }: WaitingLine) => speakers.has(who) || speakers.size < MOST_SPEAKERS;
    const isTrue = ({ who }: WaitingLine) => who !== "divya" || (view.state !== null && isFull(view.state));
    const choices = linesWhen("long_wait").filter((line) => line.sound && !teamLinesSaid.has(line) && mayJoin(line) && isTrue(line));
    const line = choices[Math.floor(random() * choices.length)];
    const wants = doneAt > PACE.realAnswerAt.restart[0] && random() < PACE.teamLineChance;
    if (!line || !wants || state.pendingYes.length > 0) return;
    await waitUntil(releasedAt + PACE.handsStart[0]);
    if (isLate()) return;
    await murmur;
    if (!view.caption?.isWaiting) return;
    const changesAt = beats.find(({ move }) => (move.do === "disk" ? move.shown === 2 : move.do === "enter" && screens[move.job]?.disk === undefined))?.at ?? doneAt;
    if (isLate() || performance.now() - releasedAt + PACE.teamLineNeeds > changesAt) return;
    teamLinesSaid.add(line);
    murmur = sayWaiting(line);
  }

  function sayWaitingLine(): Promise<void> {
    const asker = view.caption?.text.endsWith("?") ? view.caption.who : "selvam";
    const choices = linesWhen("first").filter((line) => line.who === asker && line !== lastWaiting);
    const line = choices[Math.floor(random() * choices.length)];
    if (!line) return Promise.resolve();
    lastWaiting = line;
    return sayWaiting(line);
  }

  function sayWaiting(line: WaitingLine): Promise<void> {
    show({ before: null, caption: { who: line.who, spokenIn: line.spokenIn, text: line.text, subtitle: line.subtitle, isWaiting: true } });
    if (!line.sound || !speaker) return Promise.resolve();
    const mine = current;
    if (line.who !== "selvam") show({ teammateWaiting: line.who });
    return speaker
      .play(line.sound, () => measure("first sound"))
      .catch(() => {})
      .then(() => (mine === current && view.teammateWaiting ? show({ teammateWaiting: null }) : undefined));
  }

  function isTeamFirst(): boolean {
    const speakers = unplayed.state ? sinceThePlayer(unplayed.state).map(({ who }) => who) : [];
    return new Set(speakers).size > 1 && speakers[0] !== "selvam";
  }

  async function murmurUntil(isKnown: () => boolean, isLate: () => boolean) {
    await waitUntil(releasedAt + pick(random, PACE.breathBeforeWaitingLine));
    if (isLate() || (isKnown() && (unplayed.screens.length === 0 || isTeamFirst()))) return;
    while (!isLate()) {
      murmur = sayWaitingLine();
      await murmur;
      await wait(pick(random, PACE.waitingLineAgain));
      if (isKnown()) return;
    }
  }

  function receive(event: GameEvent) {
    if (event.type === "screen") unplayed = { ...unplayed, screens: [...unplayed.screens, event] };
    if (event.type === "state") unplayed = { ...unplayed, state: event.state };
    if (event.type === "heard") show({ heard: event.text });
  }

  async function follow(ask: Ask): Promise<void> {
    const mine = current;
    const isLate = () => mine !== current;
    const isTurn = ask.do === "say" || ask.do === "speak";
    let ending: Ending | null = null;
    let review: CallReview | null = null;
    let answered = false;
    let hasSpoken = false;
    let isKnown = false;
    let isOver = false;
    let received = 0;
    const events = readAhead(askServer(ask, request.signal), (event) => {
      if (isLate()) return;
      received += 1;
      receive(event);
      if (event.type === "state" || event.type === "error") isKnown = true;
      if (event.type === "review") review = event;
      if (event.type === "ended") {
        ending = event;
        closing = { ending, review };
      }
    });
    if (isTurn) {
      void murmurUntil(() => isKnown || isOver, isLate);
      void keepHandsAlive(() => isOver || isLate());
      await events.until(() => isKnown);
      if (isLate()) return;
    }
    const { screens, state } = unplayed;
    const leads = isTeamFirst();
    const speaksFrom = isTurn ? releasedAt + pick(random, PACE.realAnswerAt.talk) : 0;
    let areHandsBusy = screens.length > 0;
    const hands = (areHandsBusy ? playHands(screens, state, isLate) : Promise.resolve()).then(() => {
      areHandsBusy = false;
    });
    try {
      for await (const event of events.items()) {
        if (isLate()) return;
        switch (event.type) {
          case "waiting_lines":
            waitingLines = event.lines;
            break;
          case "line":
            answered = true;
            if (!leads || hasSpoken) await hands;
            await waitUntil(speaksFrom);
            await murmur;
            if (view.phase === "connecting") {
              await lidOpens;
              if (isLate()) return;
              const landing = new Promise<void>((resolve) => (deskHasLanded = resolve));
              show({ phase: "call", status: "thinking" });
              await Promise.race([landing, wait(LONGEST_LANDING_MS)]);
            }
            if (isLate()) return;
            if (view.phase === "rewinding") void openMic();
            show({
              phase: "call",
              before: hasSpoken ? view.caption : null,
              caption: { who: event.who, spokenIn: event.spokenIn, text: event.text, subtitle: event.subtitle, isWaiting: false },
            });
            hasSpoken = true;
            break;
          case "state":
            if (leads) void hands.then(() => (isLate() ? undefined : showUnplayedState()));
            else showUnplayedState();
            break;
          case "voice":
            show({ status: "speaking" });
            await speaker?.play(event, () => measure("real answer")).catch(() => {
              show({ problem: "The voice could not play. Read the line and keep going." });
            });
            if (isLate()) return;
            if (areHandsBusy) show({ status: "thinking" });
            break;
          case "error":
            answered = true;
            show({
              problem: event.message,
              free: view.free || TYPED_ONLY.has(event.problem),
              canGoFree: event.problem === "cap" || event.problem === "key" || event.problem === "down",
            });
            break;
        }
      }
      await hands;
      if (isLate()) return;
      showUnplayedState();
      if (!answered && !ending && ask.do !== "hint" && ask.do !== "nudge") show({ problem: "The line broke up. Say that again, or type it." });
      if (isTurn && received === 0 && view.state) show({ state: { ...view.state, turn: view.state.turn + 1 } });
    } catch {
      await hands;
      if (isLate()) return;
      jumpToTheEnd();
      show({ problem: "Can't reach the game. Check that it is still running, then try again." });
    } finally {
      isOver = true;
    }
    if (view.phase === "connecting") {
      closeMic();
      return show({ phase: "ringing" });
    }
    if (view.phase === "rewinding") return show({ phase: "ended" });
    if (ending) return finish(ending, review);
    if (view.caption?.isWaiting) show({ caption: null });
    yourTurn();
  }

  function playHands(screens: readonly ScreenEvent[], state: GameState | null, isLate: () => boolean): Promise<void> {
    const { screens: seen, page, front } = view;
    const plan = planHands({ screens, seen: { screens: seen, page, front }, knownAt: performance.now() - releasedAt, isStill: isStill(), random });
    if (state) void sayTeamLine(state, screens, plan, isLate);
    return moveHands(plan, screens, isLate);
  }

  async function finish(ending: Ending, review: CallReview | null) {
    closing = { ending, review };
    const mine = current;
    await wait(PAUSE_BEFORE_END_MS);
    if (mine !== current) return;
    closing = null;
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

  function nextTurn({ callId, turn }: GameState) {
    lastSent = { callId, turn: Math.max(turn, lastSent.callId === callId ? lastSent.turn : 0) + 1 };
    return lastSent;
  }

  async function sendTurn(what: "hint" | "nudge" | { readonly text: string } | { readonly wav: Uint8Array<ArrayBuffer> }) {
    cancelAll();
    if (!view.state) return;
    const next = nextTurn(view.state);
    random = randomFrom(seedOf(`${next.callId}:${next.turn}`));
    if (what === "hint" || what === "nudge") {
      silence = what === "hint" ? "hinted" : "nudged";
      releasedAt = 0;
      return follow({ do: what, ...next, free: view.free });
    }
    silence = "none";
    releasedAt = performance.now();
    show({ status: "thinking", problem: null, canGoFree: false, heard: null });
    if ("text" in what) return follow({ do: "say", ...next, text: what.text, free: view.free });
    return follow({ do: "speak", ...next, wav: what.wav });
  }

  function cutToEnding(): boolean {
    const last = closing;
    if (!last) return false;
    cancelAll();
    void finish(last.ending, last.review);
    return true;
  }

  const canTalk = () => view.phase === "call" && view.status !== "listening";

  const actions = {
    choose(change: Partial<Pick<CallView, "language" | "hints" | "names" | "levelId">>) {
      if (change.levelId === undefined) {
        show(change);
        return keepSettings(view);
      }
      makeRequest.abort();
      show({ ...change, madeId: null, making: false, note: null });
    },

    async make(outage?: string) {
      if (view.phase !== "ringing" || view.part === 2 || view.making) return;
      makeRequest = new AbortController();
      const { signal } = makeRequest;
      show({ making: true, note: null, problem: null });
      const answer = await askForLevel({ language: view.language, outage }, signal);
      if (signal.aborted) return;
      show({ making: false, ...answer });
    },

    async wake() {
      if (view.phase !== "asleep") return;
      audio = new AudioContext();
      speaker = createSpeaker(audio);
      show({ phase: "waking", ...keptSettings() });
      const mine = current;
      await wait(WAKE_MS);
      if (mine === current) startRinging(1);
    },

    async pickUp() {
      if (view.phase !== "ringing" || view.making) return;
      stopRinging();
      stopRinging = () => {};
      const opened = new Promise<void>((resolve) => (lidIsOpen = resolve));
      lidOpens = Promise.race([opened, wait(isStill() ? 0 : LONGEST_LID_MS)]);
      show({ phase: "connecting", problem: null });
      void openMic();
      const { language, hints, names, levelId, madeId, state, free, part } = view;
      releasedAt = 0;
      silence = "none";
      teamLinesSaid = new Set();
      if (part === 2 && state) return follow({ do: "pick_up_again", callId: state.callId, free });
      onScreen.clear();
      show({ screens: [], page: null, messages: [], front: "desktop", hands: restingHands, free: false, state: null });
      return follow({ do: "start", language, hints, ...(madeId === null ? { levelId } : { madeId }), ...(names === OUR_NAMES ? {} : { names }) });
    },

    lidIsOpen: () => lidIsOpen(),

    deskHasLanded: () => deskHasLanded(),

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

    type(text: string): boolean {
      if (!canTalk()) return false;
      if (cutToEnding()) return true;
      const asked = view.state?.pendingYes;
      cancelAll();
      if (view.state && view.state.pendingYes.length > 0 && view.state.pendingYes !== asked) {
        yourTurn();
        return false;
      }
      void sendTurn({ text });
      return true;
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
      show({ phase: "ended", status: "yourTurn", problem: null, ending: null, review: null });
      if (state) await follow({ do: "hang_up", ...nextTurn(state) });
    },

    rewind(turn: number) {
      const { phase, review, free } = view;
      if (phase !== "ended" || !review) return;
      cancelAll();
      releasedAt = 0;
      silence = "none";
      teamLinesSaid = new Set();
      show({ phase: "rewinding", hands: restingHands, problem: null });
      void follow({ do: "rewind", from: { callId: review.callId, turn }, free });
    },

    playAgain() {
      const { language, hints, names, levelId, madeId } = view;
      cancelAll();
      show({ ...asleep, language, hints, names, levelId, madeId });
      startRinging(1);
    },

    loudness: () => speaker?.loudness() ?? 0,

    leave() {
      cancelAll();
      makeRequest.abort();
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
