import "server-only";
import { notBuilt } from "@/game/not-built";
import type { BrainForm, GameState, LevelFacts, Teammate } from "@/game/shapes";

type BrainInput = { readonly level: LevelFacts; readonly state: GameState; readonly key: string };

export type SpokenLine = { readonly text: string; readonly subtitle: string };

export interface Brain {
  understand(input: BrainInput & { readonly heard: string }): Promise<BrainForm>;
  writeLine(input: BrainInput & { readonly who: Teammate; readonly facts: string }): Promise<SpokenLine>;
}

export const sarvamBrain: Brain = {
  understand: async () => notBuilt("brain, asked to understand an order"),
  writeLine: async ({ who }) => notBuilt(`brain, asked to write a line for ${who}`),
};
