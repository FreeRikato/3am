import { notBuilt } from "@/game/not-built";
import type { PretendServer } from "@/game/server";
import type { BrainForm, GameEvent, GameState, LevelFacts } from "@/game/shapes";

type Now = { readonly level: LevelFacts; readonly state: GameState };

export type TurnInput = Now & {
  readonly turn: number;
  readonly heard: string;
  readonly form: BrainForm;
  readonly server: PretendServer;
};

export type TurnResult = { readonly state: GameState; readonly events: readonly GameEvent[] };

export type Stars = 0 | 1 | 2 | 3;

export async function takeTurn(input: TurnInput): Promise<TurnResult> {
  return notBuilt(`takeTurn, asked for turn ${input.turn}`);
}

export function passMinutes(input: Now & { readonly minutes: number }): GameState {
  return notBuilt(`passMinutes, asked for ${input.minutes} minutes`);
}

export function startSecondCall(input: Now): GameState {
  return notBuilt(`startSecondCall in ${input.level.id}`);
}

export function hasWon(input: Now): boolean {
  return notBuilt(`hasWon in ${input.level.id}`);
}

export function countStars(input: Now): Stars {
  return notBuilt(`countStars in ${input.level.id}`);
}

export function numbersMatchState(input: Now & { readonly line: string }): boolean {
  return notBuilt(`numbersMatchState for "${input.line}"`);
}
