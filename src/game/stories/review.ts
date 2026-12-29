import { momentsIn } from "@/game/rules/review";
import type { GameState, Review, ScoreEvent } from "@/game/shapes";
import { hasCause, isBroken, stepNamed, storyOf, type StoryNow } from "./facts";
import type { Story } from "./form";
import { storyStars } from "./turn";

type Call = StoryNow & { readonly saves: readonly GameState[] };

const turnOf = ({ scoreEvents }: GameState, kind: ScoreEvent["kind"]): number => scoreEvents.find((event) => event.kind === kind)?.turn ?? Infinity;

function readHabits({ story, state }: StoryNow) {
  const steps = storyOf(state).done.flatMap(({ turn, step }) => {
    const kind = stepNamed(story, step)?.kind;
    return kind ? [{ turn, kind }] : [];
  });
  return {
    didNothing: steps.length === 0,
    lookedFirst: steps[0]?.kind === "look",
    changedAt: steps.find(({ kind }) => kind !== "look")?.turn ?? Infinity,
    foundAt: turnOf(state, "cause_found"),
    fixedAt: turnOf(state, "cause_fixed"),
    backAt: turnOf(state, "app_back"),
    wasCostly: steps.some(({ kind }) => kind === "costly_fix"),
  };
}

function whatWentWell(now: StoryNow): keyof Story["report"]["didWell"] {
  const { lookedFirst, changedAt, foundAt, backAt } = readHabits(now);
  if (foundAt < changedAt) return "found_first";
  if (now.state.outcome === "won" && now.state.part === 1) return "first_call_fix";
  if (lookedFirst) return "looked_first";
  return backAt < Infinity ? "back_again" : "picked_up";
}

function whatWasMissed(now: StoryNow): keyof Story["report"]["missed"] {
  const { state } = now;
  const { lookedFirst, foundAt, fixedAt, backAt } = readHabits(now);
  if (turnOf(state, "hung_up_while_down") < Infinity) return "hung_up_while_broken";
  if (storyStars(now) === 2) return "costly";
  if (backAt < Math.min(foundAt, fixedAt)) return "fixed_blind";
  if (state.part === 2) return "left_it";
  if (state.outcome === "hung_up") return "hung_up_early";
  if (!lookedFirst) return "changed_first";
  return foundAt === Infinity ? "never_asked" : "nothing";
}

function readSkills(now: StoryNow): Review["skills"] {
  const { didNothing, lookedFirst, changedAt, foundAt, wasCostly } = readHabits(now);
  const { asked, told } = now.state.update;
  const isYes = (yes: boolean) => (yes ? "yes" : "no");
  return [
    { habit: "look_first", shown: didNothing ? "not_yet" : isYes(lookedFirst) },
    { habit: "what_changed", shown: didNothing ? "not_yet" : isYes(foundAt < Infinity) },
    { habit: "fix_safely", shown: changedAt === Infinity ? "not_yet" : isYes(!wasCostly) },
    { habit: "explain", shown: !asked && told.length === 0 ? "not_yet" : isYes(told.length > 0 && !told.some(({ tooEarly }) => tooEarly)) },
  ];
}

export function reviewStory({ story, state, saves }: Call): Review {
  const fixed = saves.find((save) => !isBroken({ story, state: save }) && !hasCause({ story, state: save }));
  const missed = story.report.missed[whatWasMissed({ story, state })];
  return {
    rewound: state.rewoundFrom !== null,
    report: {
      fixedInMinutes: fixed ? Math.round(fixed.clock.elapsedSeconds / 60) : null,
      whatBroke: story.cause,
      didWell: story.report.didWell[whatWentWell({ story, state })],
      missed: missed.text,
      nextTime: missed.nextTime,
    },
    skills: readSkills({ story, state }),
    moments: momentsIn(saves),
  };
}
