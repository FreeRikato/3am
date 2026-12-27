import { notBuilt } from "@/game/not-built";
import type { GameState, Language, SpokenLine } from "@/game/shapes";
import type { Now, Stars, Told, TurnInput, TurnResult } from "./types";
export type { Stars, Told, TurnInput, TurnResult } from "./types";

export const startCall = (input: Pick<Now, "level"> & { readonly callId: string; readonly language: Language }): GameState => notBuilt(`startCall ${input.callId}`);
export const takeTurn = async (input: TurnInput): Promise<TurnResult> => notBuilt(`takeTurn ${input.turn}`);
export const hangUp = (input: Now & { readonly turn: number }): TurnResult => notBuilt(`hangUp ${input.turn}`);
export const passMinutes = (input: Now & { readonly minutes: number }): GameState => notBuilt(`passMinutes ${input.minutes}`);
export const startSecondCall = (input: Now): GameState => notBuilt(`startSecondCall ${input.level.id}`);
export const hasWon = (input: Now): boolean => notBuilt(`hasWon ${input.level.id}`);
export const countStars = (input: Now): Stars => notBuilt(`countStars ${input.level.id}`);
export const countPoints = (input: Now): number => notBuilt(`countPoints ${input.level.id}`);
export const numbersMatchState = (input: Now & { readonly line: string; readonly facts?: string }): boolean => notBuilt(`numbersMatchState ${input.line}`);
export const lineIsTrue = (input: Now & { readonly line: SpokenLine; readonly told: Pick<Told, "facts" | "ran">; readonly heard: string }): boolean => notBuilt(`lineIsTrue ${input.line.text}`);
