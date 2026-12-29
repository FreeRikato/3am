import { agreesWithSelvam, soundsLikeNo } from "@/game/rules/consent";
import { pointsWith } from "@/game/rules/score";
import { MOST_SPEAKERS } from "@/game/rules/team";
import type { Said, Stars } from "@/game/rules/types";
import type { GameEvent, GameState, Language, Outcome, ScoreEvent } from "@/game/shapes";
import { commonLines, type CommonLine } from "@/levels/story-common";
import { mentions, plainWords, stepThatStops, type StoryChoice } from "./brain";
import { fill, hasCause, hasRunOut, isBroken, minutesUntilSecondCall, nextHint, ordersIn, pageFor, passMinutes, resultNow, stepNamed, storyOf, withStory, type StoryNow } from "./facts";
import { sayStory } from "./say";
import type { GenericChoice, Story, StoryLine, StoryResult, StoryStep } from "./form";

export type StoryTurn = { readonly state: GameState; readonly events: readonly GameEvent[]; readonly lines: readonly Said[] };
type EventBody = GameEvent extends infer E ? (E extends GameEvent ? Omit<E, "version" | "callId" | "turn"> : never) : never;
type Marks = readonly Exclude<ScoreEvent["kind"], "orders_saved" | "orders_after_call">[];

export const eventFor = ({ callId, turn }: GameState, body: EventBody): GameEvent => ({ version: 3, callId, turn, ...body });

const common = (now: StoryNow, id: CommonLine): Said => sayStory(now, commonLines[id]);
const mark = (state: GameState, kinds: Marks): GameState => ({ ...state, scoreEvents: [...state.scoreEvents, ...kinds.map((kind) => ({ kind, turn: state.turn }))] });
const isMarked = (state: GameState, kind: ScoreEvent["kind"]): boolean => state.scoreEvents.some((event) => event.kind === kind);

export const hasDone = ({ story, state }: StoryNow, kind: StoryStep["kind"]): boolean => storyOf(state).done.some(({ step }) => stepNamed(story, step)?.kind === kind);

export function storyStars(now: StoryNow): Stars {
  if (isBroken(now)) return 0;
  if (hasCause(now)) return 1;
  return hasDone(now, "costly_fix") ? 2 : 3;
}

export const storyPoints = (now: StoryNow): number => pointsWith({ state: now.state, stars: storyStars(now) });

export function endedEvent(now: StoryNow, outcome: Outcome): GameEvent {
  const { state } = now;
  const ringsAgainAtSeconds = outcome === "second_call" ? state.clock.elapsedSeconds + minutesUntilSecondCall(now) * 60 : null;
  return eventFor(state, { type: "ended", outcome, stars: storyStars(now), points: storyPoints(now), ringsAgainAtSeconds });
}

function addOrdersAfterCall(now: StoryNow): GameState {
  const { story, state } = now;
  const { facts, meter } = storyOf(state);
  const { most, perMinute, growsWhile } = story.meter;
  const untilStuck = facts.includes(growsWhile) ? (most - meter) / perMinute : Infinity;
  const count = ordersIn(now, Math.min(story.scoredMinutes, untilStuck));
  return count > 0 ? { ...state, scoreEvents: [...state.scoreEvents, { kind: "orders_after_call", turn: state.turn, count }] } : state;
}

export type StartStory = { readonly story: Story; readonly callId: string; readonly language: Language; readonly hints: boolean };

export function startStory({ story, callId, language, hints }: StartStory): GameState {
  const state: GameState = {
    version: 3,
    callId,
    levelId: story.id,
    language,
    hints,
    turn: 0,
    part: 1,
    outcome: null,
    disk: { sizeGb: 100, logsGb: 0, otherGb: 50 },
    diskReadings: [],
    settings: { debugLogging: true, releaseUndone: false },
    pendingYes: [],
    offered: null,
    talk: [],
    done: [],
    clock: { elapsedSeconds: 0 },
    appStartedSeconds: 0,
    scoreEvents: [],
    notes: { offered: false, played: [] },
    update: { asked: false, told: [] },
    rewoundFrom: null,
    story: { facts: [], meter: story.meter.atStart, readings: [], waiting: [], offered: null, done: [] },
  };
  const begun = withStory({ story, state }, { facts: Object.entries(story.facts).filter(([, fact]) => fact.atStart).map(([id]) => id) });
  return { ...begun, talk: story.opening.map((line) => sayStory({ story, state: begun }, line)) };
}

export function startSecondCall({ story, state }: StoryNow): GameState {
  const later = passMinutes({ story, state }, minutesUntilSecondCall({ story, state }));
  const second: GameState = { ...withStory({ story, state: later }, { waiting: [], offered: null }), turn: state.turn + 1, part: 2, outcome: null, pendingYes: [] };
  return { ...second, talk: [...state.talk, ...story.secondCall.opening.map((line) => sayStory({ story, state: second }, line))] };
}

const ABOUT_DELETING = /\b(delet|remov|wip|eras)\w*|டெலிட்|அழி|डिलीट|मिटा|हटा/;
const TELLS_TO_DO_IT = { do: "undo_release" } as const;

function withoutTheOrder(heard: string, step: StoryStep): string {
  const words = new Set(step.heardAs.flatMap((phrase) => phrase.split(" ")));
  return plainWords(heard)
    .split(" ")
    .filter((word) => !words.has(word) && word !== "the" && word !== "it")
    .join(" ");
}

export function agrees(heard: string, step: StoryStep): boolean {
  if (ABOUT_DELETING.test(plainWords(heard)) && !step.heardAs.some((phrase) => ABOUT_DELETING.test(phrase))) return false;
  if (agreesWithSelvam(heard, TELLS_TO_DO_IT)) return true;
  if (heard.includes("?") || soundsLikeNo(heard)) return false;
  const rest = withoutTheOrder(heard, step);
  return rest !== "" && rest !== plainWords(heard) && /^(yes|yeah|yep|sure|ok|okay)\b/.test(rest) && agreesWithSelvam(rest, TELLS_TO_DO_IT);
}

const NEGATED = /\b(dont|do not|never)\b|வேண்டாம்|வேணாம்|பண்ணாத|செய்யாத|(^| )मत( |$)/;

function isForbidden(story: Story, heard: string, step: StoryStep): boolean {
  if (step.kind === "look" || stepThatStops(story, heard)?.id === step.id) return false;
  const clauses = heard.split(/[.,;!।\n]+|\b(?:but|instead|and|then)\b/i).filter((clause) => clause.trim() !== "");
  const hasTold = clauses.some((clause) => !NEGATED.test(plainWords(clause)) && step.heardAs.some((phrase) => mentions(clause, phrase)));
  return clauses.some((clause) => NEGATED.test(plainWords(clause))) && !hasTold;
}

type Asked = { readonly state: GameState; readonly lines: readonly Said[] };

function answer(now: StoryNow, id: GenericChoice): Asked {
  const { story, state } = now;
  const broken = isBroken(now);
  const say = (line: StoryLine): Asked => ({ state, lines: [sayStory(now, line)] });
  const told = (tooEarly: boolean): GameState => ({ ...state, update: { ...state.update, told: [...state.update.told, { turn: state.turn, clear: true, tooEarly }] } });
  switch (id) {
    case "problem":
      return say(story.answers.problem);
    case "customers":
      return say(broken ? story.answers.customers.broken : story.answers.customers.working);
    case "client":
      return say(commonLines[broken ? "client_broken" : "client_working"]);
    case "tell_fixed":
      return { state: told(true), lines: [common(now, "told_too_early")] };
    case "tell_working":
      return { state: told(false), lines: [common(now, "told_working")] };
    case "how_long":
    case "what_if":
    case "off_topic":
    case "unclear":
      return say(commonLines[id]);
    case "yes":
      return say(commonLines.nothing_waiting);
    case "no":
      return say(commonLines.nothing_to_stop);
    case "cant":
    case "next_step": {
      const hint = nextHint(now);
      const offer = hint ? [sayStory(now, { who: "selvam", says: hint.offer })] : [];
      const next = hint ? withStory(now, { offered: hint.step }) : state;
      return { state: next, lines: id === "cant" ? [common(now, "cant"), ...offer] : offer };
    }
  }
}

const MOST_LETTERS = 420;

function newestThatFit(lines: readonly Said[]): readonly Said[] {
  let letters = 0;
  return lines
    .toReversed()
    .filter(({ text, subtitle }, index) => {
      letters += text.length + subtitle.length;
      return index === 0 || letters <= MOST_LETTERS;
    })
    .toReversed();
}

function inTurns(lines: readonly Said[], isWaiting: boolean): readonly Said[] {
  const everyone = [...new Set(lines.map(({ who }) => who))];
  const speakers = isWaiting ? [...everyone.filter((who) => who !== "selvam").slice(0, MOST_SPEAKERS - 1), "selvam"] : everyone.slice(0, MOST_SPEAKERS);
  return speakers.flatMap((who) => {
    const [first, ...rest] = newestThatFit(lines.filter((line) => line.who === who));
    if (!first) return [];
    return [{ ...first, text: [first, ...rest].map(({ text }) => text).join(" "), subtitle: [first, ...rest].map(({ subtitle }) => subtitle).join(" ") }];
  });
}

const isOver = ({ outcome, turn }: GameState, next: number): boolean => next <= turn || outcome !== null;

type TurnInput = StoryNow & { readonly turn: number; readonly heard: string; readonly choices: readonly StoryChoice[] };
type Queued = { readonly choice: StoryChoice; readonly isAgreed: boolean };

export function takeStoryTurn({ story, state: before, turn, heard, choices }: TurnInput): StoryTurn {
  if (isOver(before, turn)) return { state: before, events: [], lines: [] };
  const onlyTelling = choices.every((choice) => choice.kind === "generic" && (choice.id === "tell_fixed" || choice.id === "tell_working"));
  const late = passMinutes({ story, state: before }, onlyTelling ? 0 : story.minutesPerTurn);
  const { offered, waiting: asked } = storyOf(before);
  let state: GameState = { ...withStory({ story, state: late }, { offered: null }), turn, talk: [...late.talk, { who: "player", text: heard }] };
  const events: GameEvent[] = [eventFor(state, { type: "heard", text: heard })];

  if (hasRunOut({ story, state })) {
    const stuck = withStory({ story, state }, { facts: [...new Set([...storyOf(state).facts, ...story.runsOut.starts])], waiting: [] });
    state = { ...mark(stuck, ["disk_full_again"]), outcome: "lost", pendingYes: [] };
    return { state, events: [...events, endedEvent({ story, state }, "lost")], lines: [sayStory({ story, state }, story.runsOut.says)] };
  }

  const lines: Said[] = [];
  const tell = (said: readonly Said[]) => lines.push(...said.filter((line) => !lines.some(({ text }) => text === line.text)));
  const toQueue = (ids: readonly string[], isAgreed: boolean): Queued[] =>
    ids.flatMap((id, index) => {
      const step = stepNamed(story, id);
      return step ? [{ choice: { kind: "step", step }, isAgreed: isAgreed && index === 0 }] : [];
    });
  let waiting = asked;
  let hasAsked = false;
  const ranNow = new Set<string>();
  const queue: Queued[] = choices.map((choice) => ({ choice, isAgreed: false }));

  const ask = (step: StoryStep, isAgain: boolean) => {
    const question = resultNow(state, step)?.asks;
    if (!question) return;
    tell([...(isAgain ? [common({ story, state }, "yes_or_no")] : []), sayStory({ story, state }, { who: "selvam", says: question.says })]);
    hasAsked = true;
  };

  for (let next = queue.shift(); next; next = queue.shift()) {
    const { choice, isAgreed } = next;
    const [first] = waiting;
    const question = first === undefined ? undefined : stepNamed(story, first);
    if (question && choice.kind === "generic" && choice.id === "no") {
      waiting = [];
      if (queue.length === 0) tell([common({ story, state }, "cancelled")]);
      continue;
    }
    const isSame = question && choice.kind === "step" && choice.step.id === question.id;
    const isAnswer = choice.kind === "generic" && (choice.id === "yes" || choice.id === "unclear");
    if (question && (isSame || isAnswer)) {
      if (!agrees(heard, question)) {
        ask(question, true);
        break;
      }
      queue.unshift(...toQueue(waiting, true));
      waiting = [];
      continue;
    }
    if (choice.kind === "generic") {
      if (choice.id === "yes" && offered && !soundsLikeNo(heard)) {
        queue.unshift(...toQueue([offered], false));
        continue;
      }
      const isSpare = (choice.id === "yes" || choice.id === "no") && queue.length > 0;
      if (isSpare) continue;
      const answered = answer({ story, state }, choice.id);
      state = answered.state;
      tell(answered.lines);
      continue;
    }
    const { step } = choice;
    if (ranNow.has(step.id)) continue;
    const result = resultNow(state, step);
    if (!result) continue;
    if (step.id !== offered && isForbidden(story, heard, step)) {
      tell([common({ story, state }, "nothing_to_stop")]);
      continue;
    }
    if (result.asks && !isAgreed) {
      waiting = [step.id, ...queue.flatMap(({ choice: later }) => (later.kind === "step" && later.step.id !== step.id ? [later.step.id] : []))];
      ask(step, false);
      break;
    }
    ranNow.add(step.id);
    const ran = runStep({ story, state }, step, result);
    state = ran.state;
    events.push(...ran.events);
    tell(ran.lines);
  }

  const [left] = waiting;
  const still = left === undefined ? undefined : stepNamed(story, left);
  if (still && !hasAsked) ask(still, false);
  state = { ...withStory({ story, state }, { waiting: [...waiting] }), pendingYes: still ? [{ do: "yes" }] : [] };

  const outcome = outcomeAfter({ story, state });
  if (outcome) {
    state = { ...(outcome === "won" ? addOrdersAfterCall({ story, state }) : state), outcome };
    events.push(endedEvent({ story, state }, outcome));
  }
  const said = inTurns(lines, still !== undefined);
  const wantsUpdate = outcome === null && !still && !state.update.asked && state.update.told.length === 0 && isMarked(state, "cause_found") && said.every(({ who }) => who === "selvam");
  if (!wantsUpdate) return { state, events, lines: said };
  return { state: { ...state, update: { ...state.update, asked: true } }, events, lines: [...said, common({ story, state }, "want_update")] };
}

function outcomeAfter(now: StoryNow): Outcome | null {
  if (now.state.pendingYes.length > 0 || isBroken(now)) return null;
  if (!hasCause(now)) return "won";
  return now.state.part === 1 ? "second_call" : null;
}

function runStep(now: StoryNow, step: StoryStep, result: StoryResult): StoryTurn {
  const { story, state } = now;
  const { facts, meter, done } = storyOf(state);
  const changed = withStory(now, {
    facts: [...new Set([...facts, ...result.starts])].filter((fact) => !result.stops.includes(fact)),
    meter: result.meterTo ?? meter,
    offered: result.offers,
    done: result.counts ? [...done, { turn: state.turn, step: step.id }] : done,
  });
  const after = { story, state: changed };
  const marked = mark(changed, [
    ...(isBroken(now) && !isBroken(after) ? (["app_back"] as const) : []),
    ...(result.showsCause && !isMarked(state, "cause_found") ? (["cause_found"] as const) : []),
    ...(hasCause(now) && !hasCause(after) ? (["cause_fixed"] as const) : []),
    ...(step.kind === "costly_fix" ? (["risky_move"] as const) : []),
  ]);
  const { screen } = result;
  const events = screen ? [eventFor(marked, { type: "screen", command: screen.command, output: fill(after, screen.output), page: pageFor(after, screen.page) })] : [];
  return { state: marked, events, lines: result.says.map((line) => sayStory(after, line)) };
}

export function giveStoryHint({ story, state, turn }: StoryNow & { readonly turn: number }): StoryTurn {
  const hint = nextHint({ story, state });
  if (isOver(state, turn) || !state.hints || state.pendingYes.length > 0 || !hint) return { state, events: [], lines: [] };
  const next = { ...withStory({ story, state }, { offered: hint.step }), turn };
  return { state: next, events: [], lines: [sayStory({ story, state: next }, { who: "selvam", says: hint.offer })] };
}

export function giveStoryNudge({ story, state, turn }: StoryNow & { readonly turn: number }): StoryTurn {
  if (isOver(state, turn) || state.pendingYes.length > 0) return { state, events: [], lines: [] };
  const next = { ...state, turn };
  return { state: next, events: [], lines: [common({ story, state: next }, "nudge")] };
}

export function hangUpStory({ story, state, turn }: StoryNow & { readonly turn: number }): StoryTurn {
  if (isOver(state, turn)) return { state, events: [], lines: [] };
  const broken = isBroken({ story, state });
  const outcome = broken ? "lost" : hasCause({ story, state }) ? "hung_up" : "won";
  const marked = mark({ ...state, turn }, broken ? ["hung_up_while_down"] : []);
  const after: GameState = { ...addOrdersAfterCall({ story, state: withStory({ story, state: marked }, { waiting: [], offered: null }) }), outcome, pendingYes: [] };
  return { state: after, events: [endedEvent({ story, state: after }, outcome)], lines: [] };
}
