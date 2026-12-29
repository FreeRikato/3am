import { fill, fits, nextHint, resultNow, stepNamed, storyOf } from "@/game/stories/facts";
import type { GameState, LevelId } from "@/game/shapes";
import { storyFor } from "@/levels/stories";
import type { CallView, Ending } from "./session";

export const FIRST_LEVEL: LevelId = "level-1";
const ALL: readonly { readonly id: LevelId; readonly name: string }[] = [
  { id: "level-1", name: "Nobody can order" },
  { id: "level-2", name: storyFor("level-2")?.screen.choice ?? "" },
  { id: "level-3", name: storyFor("level-3")?.screen.choice ?? "" },
];
export const LEVELS = ALL.filter(({ name }) => name !== "");

export function callerWords({ levelId, part }: Pick<CallView, "levelId" | "part">): string {
  const words = storyFor(levelId)?.screen;
  if (part === 2) return words?.callingAgain ?? "The problem is coming back.";
  return words?.calling ?? "The shop’s app is down.";
}

export function storyEnding(levelId: string | undefined, { outcome, stars }: Ending) {
  const endings = storyFor(levelId)?.screen.endings;
  if (!endings) return null;
  if (outcome === "lost" || stars === 0) return endings.none;
  if (stars === 1) return endings.one;
  return stars === 2 ? endings.two : endings.three;
}

export function storyCounter(state: GameState) {
  const story = storyFor(state.levelId);
  const counter = story?.screen.counter.find(({ when }) => fits({ state }, when));
  return story && counter ? { ...counter, big: fill({ story, state }, counter.big) } : null;
}

export function storyYes(state: GameState) {
  const story = storyFor(state.levelId);
  const [waiting] = story ? storyOf(state).waiting : [];
  const step = story && waiting !== undefined ? stepNamed(story, waiting) : undefined;
  return (step && resultNow(state, step)?.asks) ?? null;
}

export function storyHint(state: GameState) {
  const story = storyFor(state.levelId);
  return story ? nextHint({ story, state }) : null;
}
