import "server-only";
import { z } from "zod";
import { gameStateSchema } from "@/game/shapes";
import type { Store } from "@/game/store";
import type { Redis } from "./redis";

const KEEP_SECONDS = 24 * 60 * 60;
const turnsSchema = z.array(z.coerce.number().int());
const fieldsSchema = z.array(z.string());
const saveSchema = z.string().nullable();

export function createRedisStore(redis: Redis): Store {
  const keyOf = (callId: string) => `call:${callId}`;
  const read = (save: string) => gameStateSchema.parse(JSON.parse(save));

  async function latestTurn(callId: string): Promise<number | null> {
    const [turns] = await redis.run(["HKEYS", keyOf(callId)]);
    const known = turnsSchema.parse(turns);
    return known.length === 0 ? null : Math.max(...known);
  }

  return {
    async save(state) {
      const { callId, turn } = state;
      const save = JSON.stringify(gameStateSchema.parse(state));
      const latest = await latestTurn(callId);
      if (latest !== null && turn < latest) return { success: false, error: "old_turn" };
      const [added] = await redis.run(["HSETNX", keyOf(callId), turn, save], ["EXPIRE", keyOf(callId), KEEP_SECONDS]);
      return added === 1 ? { success: true } : { success: false, error: "repeated_turn" };
    },
    async history({ callId }) {
      const [all] = await redis.run(["HGETALL", keyOf(callId)]);
      const saves = fieldsSchema.parse(all).filter((_, index) => index % 2 === 1).map(read);
      return saves.toSorted((one, other) => one.turn - other.turn);
    },
    async load({ callId, turn }) {
      const wanted = turn ?? (await latestTurn(callId));
      if (wanted === null) return null;
      const [found] = await redis.run(["HGET", keyOf(callId), wanted]);
      const save = saveSchema.parse(found);
      return save === null ? null : read(save);
    },
  };
}
