import type { PretendServer } from "@/game/server";
import type { Action, BrainForm, GameEvent, GameState, LevelFacts, Speaker, SpokenLanguage, SpokenLine } from "@/game/shapes";

export type Now = { readonly level: LevelFacts; readonly state: GameState };

export type TurnInput = Now & {
  readonly turn: number;
  readonly heard: string;
  readonly form: BrainForm;
  readonly server: PretendServer;
  readonly minutes: number;
};

export type Said = SpokenLine & { readonly who: Speaker; readonly spokenIn: SpokenLanguage };

export type Told = {
  readonly facts: readonly Said[];
  readonly ran: readonly Action["do"][];
  readonly asked: boolean;
  readonly detail: string;
};

export type TurnResult = {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
  readonly told?: Told;
};

export type Stars = 0 | 1 | 2 | 3;
