import type { Action, GameEvent, GameState, Outcome, ScoreEvent, SpokenLine } from "@/game/shapes";
import { agreesTo, isOnlyYes, soundsLikeNo } from "./consent";
import { isFull, minutesUntilSecondCall, passMinutes } from "./disk";
import { lineForStep, sayLine } from "./facts";
import { keepOffLimits } from "./off-limits";
import { addOrdersAfterCall, countPoints, countStars, hasWon } from "./score";
import { settleDebug } from "./settings";
import type { Now, TurnInput, TurnResult } from "./types";

type Step = { readonly action: Action; readonly confirmed: boolean };
type EventBody = GameEvent extends infer E ? (E extends GameEvent ? Omit<E, "version" | "callId" | "turn"> : never) : never;

const isSame = (one: Action, other: Action): boolean => JSON.stringify(one) === JSON.stringify(other);

function readAnswer({ level, state, heard, form: { steps: written } }: TurnInput): readonly Action[] {
  const allowed = settleDebug(heard, keepOffLimits(heard, written));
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
  if (!repeats || !agreesTo(heard, asked)) return form.steps;
  return [{ do: "yes" }, ...form.steps.filter((step) => step.do !== "yes" && !isSame(step, asked))];
}

export const isStrayYes = ({ state, heard, form }: Pick<TurnInput, "state" | "heard" | "form">): boolean =>
  state.pendingYes.length === 0 && !state.offered && form.steps.every((step) => step.do === "yes") && !isOnlyYes(heard);

const isAnswer = ({ do: name }: Action): boolean => name === "yes" || name === "no";

const eventFor = (state: GameState, body: EventBody): GameEvent => ({
  version: 3,
  callId: state.callId,
  turn: state.turn,
  ...body,
});

const endedEvent = (now: Now, outcome: Outcome): GameEvent =>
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
    return { state, events, told: { facts: [sayLine({ level, state }, "lost_full")], ran: [], asked: false, detail: "" } };
  }

  const facts: SpokenLine[] = [];
  const ran: Action["do"][] = [];
  const shown: string[] = [];
  let asked = false;
  let waiting: readonly Action[] = state.pendingYes;
  const wasFull = isFull(state);
  const queue: Step[] = readAnswer(input).map((action) => ({ action, confirmed: false }));

  for (let step = queue.shift(); step; step = queue.shift()) {
    const { action, confirmed } = step;
    const [question] = waiting;
    if (action.do === "yes" && question) {
      if (!agreesTo(heard, question)) {
        facts.push(sayLine({ level, state }, "yes_or_no"));
        asked = true;
        break;
      }
      const rest = queue.splice(0).filter((next) => !waiting.some((one) => isSame(one, next.action)));
      queue.push(...waiting.map((next, index) => ({ action: next, confirmed: index === 0 })), ...rest);
      waiting = [];
      continue;
    }
    if (action.do === "no" && waiting.length > 0) {
      waiting = [];
      if (!queue.some((next) => level.riskyActions.includes(next.action.do))) facts.push(sayLine({ level, state }, "cancelled"));
      continue;
    }
    if (level.riskyActions.includes(action.do) && !confirmed) {
      waiting = [action, ...queue.map((next) => next.action).filter((next) => !isAnswer(next))];
      const all = action.do === "delete_logs" && action.keep_last_hours === 0;
      const hours = action.do === "delete_logs" ? action.keep_last_hours : 0;
      facts.push(sayLine({ level, state }, all ? "ask_delete_all" : "ask_delete_some", { hours }));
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
    const line = lineForStep({ level, state, before, action, refused, command: result.command, output: result.output });
    if (!facts.some((fact) => fact.text === line.text)) facts.push(line);
    if (action.do === "explain" && action.topic === "df") state = { ...state, offered: { do: "check_disk" } };
  }

  if (waiting.length > 0 && !asked) facts.push(sayLine({ level, state }, "still_waiting"));
  state = { ...state, pendingYes: [...waiting] };
  if (wasFull && !isFull(state) && ran.findLast((name) => name !== "wont_do") === "delete_logs") facts.push(sayLine({ level, state }, "orders_back"));
  const outcome = outcomeAfter({ level, state });
  if (outcome) {
    state = { ...(outcome === "won" ? addOrdersAfterCall({ level, state }) : state), outcome };
    if (outcome === "won") facts.push(sayLine({ level, state }, "won"));
    events.push(endedEvent({ level, state }, outcome));
  }
  return { state, events, told: { facts, ran, asked, detail: shown.join("\n") } };
}

export function giveHint({ level, state, turn }: Now & { readonly turn: number }): TurnResult {
  if (hasEnded({ state, turn }) || !state.hints || state.pendingYes.length > 0) return { state, events: [] };
  const first = state.part === 1;
  const line = sayLine({ level, state }, first ? "hint_first" : "hint_second");
  const offered: Action = { do: first ? "find_big" : "find_log_writer" };
  return { state: { ...state, turn, offered }, events: [], told: { facts: [line], ran: [], asked: true, detail: "" } };
}

export function hangUp({ level, state, turn }: Now & { readonly turn: number }): TurnResult {
  if (hasEnded({ state, turn })) return { state, events: [] };
  const down = isFull(state);
  const outcome = down ? "lost" : hasWon({ level, state }) ? "won" : "hung_up";
  const scored = addScore({ ...state, turn }, down ? ["hung_up_while_down"] : []);
  const after: GameState = { ...addOrdersAfterCall({ level, state: scored }), outcome, pendingYes: [] };
  return { state: after, events: [endedEvent({ level, state: after }, outcome)] };
}
