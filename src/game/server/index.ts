import { notBuilt } from "@/game/not-built";
import type { Action, GameState, LevelFacts } from "@/game/shapes";

export type ServerInput = {
  readonly level: LevelFacts;
  readonly state: GameState;
  readonly action: Action;
};

export type ServerResult = {
  readonly state: GameState;
  readonly command: string;
  readonly output: string;
};

export interface PretendServer {
  run(input: ServerInput): Promise<ServerResult>;
}

export const pretendServer: PretendServer = {
  run: async ({ action }) => notBuilt(`pretend server, asked to ${action.do}`),
};
