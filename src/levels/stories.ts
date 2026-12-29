import type { LevelId } from "@/game/shapes";
import type { Story } from "@/game/stories/form";
import { level2 } from "./level-2";

export const stories: Readonly<Partial<Record<LevelId, Story>>> = { "level-2": level2 };

export const storyFor = (levelId: string | undefined): Story | null => Object.values(stories).find((story) => story.id === levelId) ?? null;
