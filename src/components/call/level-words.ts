import { fill, fits, nextHint, resultNow, stepNamed, storyOf } from "@/game/stories/facts";
import { levelIdSchema, type GameState, type LevelId } from "@/game/shapes";
import { madeScreen } from "@/levels/made";
import { stories, storyFor, storyIn } from "@/levels/stories";
import type { CallView, Ending } from "./session";

export const FIRST_LEVEL: LevelId = "level-1";
export const LEVELS: readonly { readonly id: LevelId; readonly name: string }[] = [
  { id: "level-1", name: "Nobody can order" },
  ...levelIdSchema.exclude(["level-1"]).options.map((id) => ({ id, name: stories[id].screen.choice })),
];

export const MADE = "made";
const screenFor = (levelId: string | undefined) => (levelId === MADE ? madeScreen : storyFor(levelId)?.screen);

export function callerWords({ levelId, part }: Pick<CallView, "levelId" | "part">): string {
  const words = screenFor(levelId);
  if (part === 2) return words?.callingAgain ?? "The problem is coming back.";
  return words?.calling ?? "The shop’s app is down.";
}

export function storyEnding(levelId: string | undefined, { outcome, stars }: Ending) {
  const endings = screenFor(levelId)?.endings;
  if (!endings) return null;
  if (outcome === "lost" || stars === 0) return endings.none;
  if (stars === 1) return endings.one;
  return stars === 2 ? endings.two : endings.three;
}

export function storyCounter(state: GameState) {
  const story = storyIn(state);
  const counter = story?.screen.counter.find(({ when }) => fits({ state }, when));
  return story && counter ? { ...counter, big: fill({ story, state }, counter.big) } : null;
}

export function storyYes(state: GameState) {
  const story = storyIn(state);
  const [waiting] = story ? storyOf(state).waiting : [];
  const step = story && waiting !== undefined ? stepNamed(story, waiting) : undefined;
  return (step && resultNow(state, step)?.asks) ?? null;
}

export function storyHint(state: GameState) {
  const story = storyIn(state);
  return story ? nextHint({ story, state }) : null;
}
