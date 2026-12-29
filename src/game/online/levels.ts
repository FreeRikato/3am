import { countPoints } from "@/game/rules";
import type { GameState } from "@/game/shapes";
import { storyPoints } from "@/game/stories/turn";
import { level1 } from "@/levels/level-1";
import { stories } from "@/levels/stories";

export type ScoredLevel = { readonly id: string; readonly pointsFor: (state: GameState) => number };

export const LEVELS: readonly [ScoredLevel, ...ScoredLevel[]] = [
  { id: "level-1", pointsFor: (state) => countPoints({ level: level1, state }) },
  ...Object.values(stories).map((story): ScoredLevel => ({ id: story.id, pointsFor: (state) => storyPoints({ story, state }) })),
];
