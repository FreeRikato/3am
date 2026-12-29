import type { GameState, LevelId } from "@/game/shapes";
import type { MadeForm } from "@/game/shapes/made";
import type { Story } from "@/game/stories/form";
import { level2 } from "./level-2";
import { level3 } from "./level-3";
import { storyFromForm } from "./made";

export const stories: Readonly<Record<Exclude<LevelId, "level-1">, Story>> = { "level-2": level2, "level-3": level3 };

export const storyFor = (levelId: string | undefined): Story | null => Object.values(stories).find((story) => story.id === levelId) ?? null;

const known = new WeakMap<MadeForm, Story>();

export function storyIn({ levelId, made }: Pick<GameState, "levelId" | "made">): Story | null {
  if (!made) return storyFor(levelId);
  const story = known.get(made) ?? storyFromForm(made);
  known.set(made, story);
  return story;
}
