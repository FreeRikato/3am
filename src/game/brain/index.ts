import "server-only";
import { notBuilt } from "@/game/not-built";
import type { BrainForm, GameState, LevelFacts, SpokenLine, Teammate } from "@/game/shapes";

type BrainInput = { readonly level: LevelFacts; readonly state: GameState; readonly heard: string };

export type LineInput = BrainInput & {
  readonly who: Teammate;
  readonly example: SpokenLine;
  readonly detail?: string;
};

export interface Brain {
  understand(input: BrainInput): Promise<BrainForm>;
  writeLine(input: LineInput): Promise<SpokenLine>;
}

export const sarvamBrain: Brain = {
  understand: async () => notBuilt("brain, asked to understand an order"),
  writeLine: async ({ who }) => notBuilt(`brain, asked to write a line for ${who}`),
};
