import "server-only";
import { gameStateSchema, type GameState } from "@/game/shapes";

export type SaveResult =
  | { readonly success: true }
  | { readonly success: false; readonly error: "old_turn" | "repeated_turn" };

export interface Store {
  save(state: GameState): Promise<SaveResult>;
  history(of: { readonly callId: string }): Promise<readonly GameState[]>;
  load(at: { readonly callId: string; readonly turn?: number }): Promise<GameState | null>;
}

type Call = { latestTurn: number; readonly saves: Map<number, string> };

export function createMemoryStore(): Store {
  const calls = new Map<string, Call>();
  return {
    async save(state) {
      const { callId, turn } = state;
      const save = JSON.stringify(gameStateSchema.parse(state));
      const call = calls.get(callId);
      if (!call) {
        calls.set(callId, { latestTurn: turn, saves: new Map([[turn, save]]) });
        return { success: true };
      }
      if (turn === call.latestTurn) return { success: false, error: "repeated_turn" };
      if (turn < call.latestTurn) return { success: false, error: "old_turn" };
      call.saves.set(turn, save);
      call.latestTurn = turn;
      return { success: true };
    },
    async history({ callId }) {
      const saves = calls.get(callId)?.saves.values() ?? [];
      return Array.from(saves, (save) => gameStateSchema.parse(JSON.parse(save)));
    },
    async load({ callId, turn }) {
      const call = calls.get(callId);
      const save = call?.saves.get(turn ?? call.latestTurn);
      return save === undefined ? null : gameStateSchema.parse(JSON.parse(save));
    },
  };
}
