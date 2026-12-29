import "server-only";
import type { BrainForm, GameState, Language, LevelFacts, SpokenLine, Teammate } from "@/game/shapes";

type BrainInput = { readonly level: LevelFacts; readonly state: GameState; readonly heard: string; readonly signal?: AbortSignal };
type OrderInput = BrainInput & { readonly onlyOrders?: boolean };

export type LineInput = BrainInput & {
  readonly who: Teammate;
  readonly example: SpokenLine;
  readonly detail?: string;
  readonly fromScreen?: boolean;
};

export type Foreign = { readonly heard: string; readonly language: Language; readonly asked: string; readonly signal?: AbortSignal };

export interface Brain {
  understand(input: OrderInput): Promise<BrainForm>;
  writeLine(input: LineInput): Promise<SpokenLine>;
  inEnglish(input: Foreign): Promise<string>;
}

export { createSarvamBrain } from "./sarvam";
