import "server-only";
import type { BrainForm, GameState, LevelFacts, SpokenLine, Teammate } from "@/game/shapes";

type BrainInput = { readonly level: LevelFacts; readonly state: GameState; readonly heard: string; readonly signal?: AbortSignal };

export type LineInput = BrainInput & {
  readonly who: Teammate;
  readonly example: SpokenLine;
  readonly detail?: string;
  readonly fromScreen?: boolean;
};

export interface Brain {
  understand(input: BrainInput): Promise<BrainForm>;
  writeLine(input: LineInput): Promise<SpokenLine>;
}

export { createSarvamBrain } from "./sarvam";
