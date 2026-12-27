import type { Action, DidWell, GameState, LevelFacts, Missed, Review, ScoreEvent } from "@/game/shapes";
import { countStars, hasWon } from "./score";

type Call = { readonly level: LevelFacts; readonly saves: readonly GameState[]; readonly state: GameState };
type Name = Action["do"];

export const LOOKS: readonly Name[] = ["check_errors", "check_disk", "find_big", "find_log_writer", "open_page", "look_up"];
const CHANGES: readonly Name[] = ["delete_logs", "turn_off_debug", "undo_release", "restart"];

const turnOf = ({ scoreEvents }: GameState, kind: ScoreEvent["kind"]): number =>
  scoreEvents.find((event) => event.kind === kind)?.turn ?? Infinity;

function readHabits(state: GameState) {
  const steps = state.done.filter((step) => LOOKS.includes(step.do) || CHANGES.includes(step.do));
  const [first] = steps;
  return {
    first: first?.do,
    lookedFirst: first !== undefined && LOOKS.includes(first.do),
    changedAt: steps.find((step) => CHANGES.includes(step.do))?.turn ?? Infinity,
    foundAt: turnOf(state, "cause_found"),
    fixedAt: turnOf(state, "cause_fixed"),
    clearedAt: turnOf(state, "app_back"),
    lostLogs: turnOf(state, "evidence_lost") < Infinity,
  };
}

function whatWentWell({ state }: Call): DidWell {
  const { first, lookedFirst, changedAt, foundAt, clearedAt, lostLogs } = readHabits(state);
  if (foundAt < changedAt) return "found_first";
  if (state.outcome === "won" && state.part === 1) return "first_call_fix";
  if (first === "check_errors") return "error_first";
  if (lookedFirst) return "looked_first";
  if (clearedAt === Infinity) return "picked_up";
  return lostLogs ? "orders_back" : "kept_logs";
}

function whatWasMissed({ level, state }: Call): Missed {
  const { lookedFirst, foundAt, fixedAt, clearedAt } = readHabits(state);
  if (turnOf(state, "hung_up_while_down") < Infinity) return "hung_up_while_down";
  if (countStars({ level, state }) === 2) return "evidence_lost";
  if (clearedAt < Math.min(foundAt, fixedAt)) return "cleared_blind";
  if (state.part === 2) return "left_it_on";
  if (state.outcome === "hung_up") return "hung_up_early";
  if (!lookedFirst) return "changed_first";
  return foundAt === Infinity ? "never_asked" : "nothing";
}

function readSkills(state: GameState): Review["skills"] {
  const { first, lookedFirst, changedAt, foundAt, lostLogs } = readHabits(state);
  const isYes = (yes: boolean) => (yes ? "yes" : "no");
  const didNothing = first === undefined;
  const { asked, told } = state.update;
  const toldNothing = !asked && told.length === 0;
  return [
    { habit: "look_first", shown: didNothing ? "not_yet" : isYes(lookedFirst) },
    { habit: "what_changed", shown: didNothing ? "not_yet" : isYes(foundAt < Infinity) },
    { habit: "fix_safely", shown: changedAt === Infinity ? "not_yet" : isYes(!lostLogs) },
    { habit: "explain", shown: toldNothing ? "not_yet" : isYes(told.some(({ clear }) => clear) && !told.some(({ tooEarly }) => tooEarly)) },
  ];
}

function turnThatHurtMost(state: GameState): number | null {
  if (state.outcome !== "lost") return null;
  return Math.min(turnOf(state, "hung_up_while_down"), turnOf(state, "app_back"));
}

export function momentsIn(saves: readonly GameState[]): Review["moments"] {
  const last = saves.at(-1);
  const worst = last ? turnThatHurtMost(last) : null;
  return saves.flatMap((save, index) => {
    const before = saves[index - 1];
    if (!before || before.outcome !== null) return [];
    const said = save.talk.slice(before.talk.length).find((line) => line.who === "player")?.text ?? null;
    if (said === null && save.outcome === null) return [];
    const { turn, part } = save;
    return [{ turn, part, elapsedSeconds: before.clock.elapsedSeconds, said, hurtMost: turn === worst }];
  });
}

export function reviewCall(call: Call): Review {
  const { level, saves, state } = call;
  const fixed = saves.find((save) => hasWon({ level, state: save }));
  const missed = level.report.missed[whatWasMissed(call)];
  return {
    rewound: state.rewoundFrom !== null,
    report: {
      fixedInMinutes: fixed ? Math.round(fixed.clock.elapsedSeconds / 60) : null,
      whatBroke: level.cause,
      didWell: level.report.didWell[whatWentWell(call)],
      missed: missed.text,
      nextTime: missed.nextTime,
    },
    skills: readSkills(state),
    moments: momentsIn(saves),
  };
}
