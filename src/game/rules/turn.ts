import type { Action, GameEvent, GameState, Outcome, ScoreEvent } from "@/game/shapes";
import { agreesWithSelvam, deleteBeforeCopy, isOnlyYes, soundsLikeNo, wantsSomeKept, whyNot } from "./consent";
import { isFull, minutesUntilSecondCall, passMinutes } from "./disk";
import { lineForStep, sayLine } from "./facts";
import { hearCustomers } from "./notes";
import { keepOffLimits } from "./off-limits";
import { namedIn } from "./names";
import { settleQuestion } from "./questions";
import { addOrdersAfterCall, countPoints, countStars, hasWon } from "./score";
import { settleDebug } from "./settings";
import { askRightPerson, inTurns, isForTeam, sayDivya, sayKarthik } from "./team";
import { keepToTheUpdate, wantsUpdate, withUpdate } from "./update";
import type { Now, Said, TurnInput, TurnResult } from "./types";

type Step = { readonly action: Action; readonly confirmed: boolean };
type EventBody = GameEvent extends infer E ? (E extends GameEvent ? Omit<E, "version" | "callId" | "turn"> : never) : never;

const isSame = (one: Action, other: Action): boolean => JSON.stringify(one) === JSON.stringify(other);

function readAnswer({ level, state, heard, form: { steps: written } }: TurnInput): readonly Action[] {
  const allowed = settleDebug(heard, keepOffLimits(heard, keepToTheUpdate({ level, state }, heard, written)));
  const form = { steps: allowed.filter((step, index) => allowed.findIndex((one) => isSame(one, step)) === index) };
  const [asked] = state.pendingYes;
  if (!asked) {
    const { offered } = state;
    const accepts = offered && !soundsLikeNo(heard);
    if (accepts) return form.steps.map((step) => (step.do === "yes" ? offered : step));
    const others = form.steps.filter((step) => step.do !== "yes");
    return others.length > 0 ? others : form.steps;
  }
  const isRisky = (step: Action) => level.riskyActions.includes(step.do);
  const repeats = form.steps.some((step) => isSame(step, asked));
  const changes = form.steps.some((step) => isRisky(step) && !isSame(step, asked));
  const saidYes = form.steps.some((step) => step.do === "yes");
  if (saidYes && changes) return form.steps.filter((step) => step.do !== "yes");
  const missed = isOnlyYes(heard) || form.steps.every((step) => step.do === "no" || isLost(step));
  if (!(repeats || saidYes || missed) || !agreesWithSelvam(answerIn({ level, state }, heard), asked)) {
    return whyNot(heard) ? form.steps.map((step) => (isOther(step) || movesFiles(step) ? { do: "unclear" } : step)) : form.steps;
  }
  const rest = form.steps.filter((step) => !isAnswer(step) && !isSame(step, asked) && !isLost(step));
  return [{ do: "yes" }, ...rest.filter((step) => !isOther(step) || !(isOnlyYes(heard) || whyNot(heard)))];
}

const isLost = ({ do: name }: Action): boolean => name === "unclear" || name === "off_topic";
const isOther = (step: Action): boolean => step.do === "wont_do" && step.about === "other";
const movesFiles = (step: Action): boolean => step.do === "look_up" && /\b(mv|cp|rsync|tar|g?zip|logrotate)\b/.test(step.command);

const askedAgain = ["ask_again_some", "ask_again_some_short", "ask_again_all", "ask_again_all_short"] as const;

function answerIn({ level, state }: Now, heard: string): string {
  const [asked] = state.pendingYes;
  const hours = asked?.do === "delete_logs" ? asked.keep_last_hours : 0;
  const last = state.talk.findLast((line) => line.who === "selvam")?.text ?? "";
  const heKnows = askedAgain.some((id) => last.endsWith(sayLine({ level, state }, id, { hours }).text));
  return heKnows ? deleteBeforeCopy(heard) : heard;
}

function askFirst(now: Now, action: Action, isAgain: boolean): Said {
  const hours = action.do === "delete_logs" ? action.keep_last_hours : 0;
  const all = action.do === "delete_logs" && hours === 0;
  if (!isAgain) return sayLine(now, all ? "ask_delete_all" : "ask_delete_some", { hours });
  const line = sayLine(now, all ? "ask_again_all" : "ask_again_some", { hours });
  const lastAsked = now.state.talk.findLast(({ who, text }) => who === "selvam" && text.endsWith("?"));
  return lastAsked?.text.endsWith(line.text) ? sayLine(now, all ? "ask_again_all_short" : "ask_again_some_short", { hours }) : line;
}

export const isStrayYes = ({ state, heard, form }: Pick<TurnInput, "state" | "heard" | "form">): boolean =>
  state.pendingYes.length === 0 && !state.offered && form.steps.every((step) => step.do === "yes") && !isOnlyYes(heard);

type AboutCustomers = Extract<Action, { do: "ask_team" }> & { readonly about: "customers" | "voice_notes" };
const isAboutCustomers = (step: Action): step is AboutCustomers => step.do === "ask_team" && (step.about === "customers" || step.about === "voice_notes");

function isAfterWhy(action: Action): boolean {
  if (action.do === "answer_question") return action.about === "problem" || action.about === "next_step";
  if (action.do === "ask_team") return action.about === "orders";
  return ["check_errors", "check_disk", "find_log_writer", "restart", "turn_off_debug", "undo_release"].includes(action.do);
}

const isAnswer = ({ do: name }: Action): boolean => name === "yes" || name === "no";

const eventFor = (state: GameState, body: EventBody): GameEvent => ({
  version: 3,
  callId: state.callId,
  turn: state.turn,
  ...body,
});

export const endedEvent = (now: Now, outcome: Outcome): GameEvent =>
  eventFor(now.state, { type: "ended", outcome, stars: countStars(now), points: countPoints(now), ringsAgainAtSeconds: ringsAgainAt(now, outcome) });

function ringsAgainAt(now: Now, outcome: Outcome): number | null {
  if (outcome !== "second_call") return null;
  return now.state.clock.elapsedSeconds + Math.round(minutesUntilSecondCall(now) * 60);
}

const addScore = (state: GameState, kinds: readonly Exclude<ScoreEvent["kind"], "orders_saved" | "orders_after_call">[]): GameState => ({
  ...state,
  scoreEvents: [...state.scoreEvents, ...kinds.map((kind) => ({ kind, turn: state.turn }))],
});

function scoreStep(before: GameState, after: GameState, action: Action, shown: string): GameState {
  const known = (kind: ScoreEvent["kind"]) => before.scoreEvents.some((event) => event.kind === kind);
  const sawCause =
    (action.do === "find_log_writer" && before.settings.debugLogging) ||
    (action.do === "open_page" && action.page === "releases") ||
    shown.includes("LOG_LEVEL=debug");
  const lostEvidence = action.do === "delete_logs" && action.keep_last_hours === 0 && before.disk.logsGb > 0;
  return addScore(after, [
    ...(isFull(before) && !isFull(after) ? (["app_back"] as const) : []),
    ...(sawCause && !known("cause_found") ? (["cause_found"] as const) : []),
    ...(before.settings.debugLogging && !after.settings.debugLogging ? (["cause_fixed"] as const) : []),
    ...(lostEvidence ? (["risky_move", "evidence_lost"] as const) : []),
  ]);
}

function outcomeAfter({ level, state }: Now): Outcome | null {
  if (state.pendingYes.length > 0 || isFull(state)) return null;
  if (hasWon({ level, state })) return "won";
  return state.part === 1 ? "second_call" : null;
}

const hasEnded = ({ state, turn }: { readonly state: GameState; readonly turn: number }): boolean =>
  turn <= state.turn || state.outcome !== null;

export async function takeTurn(input: TurnInput): Promise<TurnResult> {
  const { level, turn, heard, server, minutes } = input;
  if (hasEnded(input)) return { state: input.state, events: [] };

  const late = passMinutes({ level, state: input.state, minutes });
  let state: GameState = { ...late, turn, offered: null, talk: [...late.talk, { who: "player", text: heard }] };
  const events: GameEvent[] = [eventFor(state, { type: "heard", text: heard })];
  if (state.part === 2 && isFull(state)) {
    state = { ...addScore(state, ["disk_full_again"]), outcome: "lost", pendingYes: [] };
    events.push(endedEvent({ level, state }, "lost"));
    return { state, events, told: { facts: [sayDivya({ level, state }, "orders_stopped")], ran: [], asked: false, detail: "" } };
  }

  const facts: Said[] = [];
  const ran: Action["do"][] = [];
  const shown: string[] = [];
  const cantDo = whyNot(heard);
  const reason = cantDo ? sayLine({ level, state }, cantDo) : null;
  const tell = (line: Said | null) => {
    if (line && !facts.some((fact) => fact.text === line.text)) facts.push(line);
  };
  let asked = false;
  let agreed = false;
  let looksForWhy = false;
  let waiting: readonly Action[] = state.pendingYes;
  const wasFull = isFull(state);
  const named = namedIn(heard);
  const steps = readAnswer(input).map((step) => askRightPerson(heard, settleQuestion(heard, step, named), named));
  const isAsking = waiting.length > 0 || steps.some((step) => level.riskyActions.includes(step.do));
  const inOrder = isAsking ? [...steps.filter(isForTeam), ...steps.filter((step) => !isForTeam(step))] : steps;
  const queue: Step[] = inOrder.map((action) => ({ action, confirmed: false }));

  for (let step = queue.shift(); step; step = queue.shift()) {
    const { action, confirmed } = step;
    const [question] = waiting;
    const agrees = action.do === "yes" && question && agreesWithSelvam(answerIn({ level, state: input.state }, heard), question);
    if (question && !agrees && (action.do === "yes" || isLost(action) || isSame(action, question))) {
      const later = queue.map((next) => next.action).filter((next) => !isAnswer(next) && !isLost(next) && !waiting.some((one) => isSame(one, next)));
      const narrows = question.do === "delete_logs" && question.keep_last_hours === 0 && wantsSomeKept(heard);
      const next = narrows ? { ...question, keep_last_hours: level.logs.usualKeepHours } : question;
      waiting = [next, ...waiting.slice(1), ...later];
      tell(reason);
      facts.push(askFirst({ level, state }, next, !narrows));
      asked = true;
      break;
    }
    if (agrees) {
      const rest = queue.splice(0).filter((next) => !waiting.some((one) => isSame(one, next.action)));
      queue.push(...waiting.map((next, index) => ({ action: next, confirmed: index === 0 })), ...rest);
      waiting = [];
      agreed = true;
      continue;
    }
    if (action.do === "no" && waiting.length > 0) {
      waiting = [];
      if (!queue.some((next) => level.riskyActions.includes(next.action.do))) facts.push(sayLine({ level, state }, "cancelled"));
      continue;
    }
    if (level.riskyActions.includes(action.do) && !confirmed) {
      waiting = [action, ...queue.map((next) => next.action).filter((next) => !isAnswer(next))];
      const [before] = state.pendingYes;
      tell(reason);
      facts.push(askFirst({ level, state }, action, before !== undefined && !agreed && isSame(action, before)));
      asked = true;
      break;
    }
    const before = state;
    const result = await server.run({ level, state, action });
    state = scoreStep(before, result.state, action, result.output);
    const refused = result.refused === true;
    if (!refused) {
      ran.push(action.do);
      state = { ...state, done: [...state.done, { turn, do: action.do }] };
    }
    if (result.command !== "") {
      const { command, output, page = null } = result;
      shown.push(`$ ${command}\n${output}`);
      events.push(eventFor(state, { type: "screen", command, output, page }));
    }
    if (action.do === "tell_client") state = withUpdate({ level, state }, action);
    looksForWhy ||= isAfterWhy(action);
    if (isAboutCustomers(action)) {
      const heardFrom = hearCustomers({ level, state }, { about: action.about, canPlay: !isAsking && steps.length === 1 });
      state = heardFrom.state;
      heardFrom.facts.forEach(tell);
      continue;
    }
    const line = lineForStep({ level, state, named, before, action, refused, command: result.command, output: result.output });
    tell(isOther(action) && reason ? reason : line);
    if (action.do === "explain" && action.topic === "df") state = { ...state, offered: { do: "check_disk" } };
  }

  if (agreed) tell(reason);
  if (waiting.length > 0 && !asked) facts.push(sayLine({ level, state }, "still_waiting"));
  if (looksForWhy && waiting.length === 0 && isFull(state) && !state.settings.debugLogging) tell(sayLine({ level, state }, "old_logs_left"));
  state = { ...state, pendingYes: [...waiting] };
  if (wasFull && !isFull(state) && ran.findLast((name) => name !== "wont_do") === "delete_logs") facts.push(sayDivya({ level, state }, "orders_back"));
  const outcome = outcomeAfter({ level, state });
  if (outcome) {
    state = { ...(outcome === "won" ? addOrdersAfterCall({ level, state }) : state), outcome };
    if (outcome === "won") facts.push(sayLine({ level, state }, "won"));
    if (outcome === "won" && state.part === 2 && !facts.some(({ who }) => who === "karthik")) facts.push(sayKarthik({ level, state }, "not_telling"));
    events.push(endedEvent({ level, state }, outcome));
  }
  const said = inTurns({ level, state }, { heard, named, facts });
  const onlySelvam = said.length > 0 && said.every(({ who }) => who === "selvam");
  const askNow = onlySelvam && wantsUpdate({ level, state }, ran);
  if (askNow) state = { ...state, update: { ...state.update, asked: true } };
  const told = askNow ? [...said, sayKarthik({ level, state }, "want_update")] : said;
  return { state, events, told: { facts: told, ran, asked, detail: shown.join("\n") } };
}

export function giveHint({ level, state, turn }: Now & { readonly turn: number }): TurnResult {
  if (hasEnded({ state, turn }) || !state.hints || state.pendingYes.length > 0) return { state, events: [] };
  const first = state.part === 1;
  const offered: Action = { do: first ? "find_big" : "find_log_writer" };
  if (state.done.some((one) => one.do === offered.do)) return { state, events: [] };
  const line = sayLine({ level, state }, first ? "hint_first" : "hint_second");
  return { state: { ...state, turn, offered }, events: [], told: { facts: [line], ran: [], asked: true, detail: "" } };
}

export function giveNudge({ level, state, turn }: Now & { readonly turn: number }): TurnResult {
  if (hasEnded({ state, turn }) || state.pendingYes.length > 0) return { state, events: [] };
  return { state: { ...state, turn }, events: [], told: { facts: [sayKarthik({ level, state }, "nudge")], ran: [], asked: true, detail: "" } };
}

export function hangUp({ level, state, turn }: Now & { readonly turn: number }): TurnResult {
  if (hasEnded({ state, turn })) return { state, events: [] };
  const down = isFull(state);
  const outcome = down ? "lost" : hasWon({ level, state }) ? "won" : "hung_up";
  const scored = addScore({ ...state, turn }, down ? ["hung_up_while_down"] : []);
  const after: GameState = { ...addOrdersAfterCall({ level, state: scored }), outcome, pendingYes: [] };
  return { state: after, events: [endedEvent({ level, state: after }, outcome)] };
}
