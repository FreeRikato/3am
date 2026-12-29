import type { LevelId } from "@/game/shapes";
import type { Story } from "@/game/stories/form";
import { level2 } from "./level-2";
import { level3 } from "./level-3";

export const stories: Readonly<Record<Exclude<LevelId, "level-1">, Story>> = { "level-2": level2, "level-3": level3 };

export const storyFor = (levelId: string | undefined): Story | null => Object.values(stories).find((story) => story.id === levelId) ?? null;
