import type { GameState } from "@/game/shapes";

export const sinceThePlayer = ({ talk }: GameState): GameState["talk"] => talk.slice(talk.findLastIndex(({ who }) => who === "player") + 1);
