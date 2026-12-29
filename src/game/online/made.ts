import "server-only";
import { randomUUID } from "node:crypto";
import { madeFormSchema, type MadeForm } from "@/game/shapes/made";
import { dayIn } from "./limits";
import type { Redis } from "./redis";

const KEEP_SECONDS = 24 * 60 * 60;
const keyOf = (madeId: string) => `made:${madeId}`;

export function createMadeShelf({ redis, now = Date.now }: { readonly redis: Redis; readonly now?: () => number }) {
  return {
    async takeToday(visitor: string): Promise<boolean> {
      const [taken] = await redis.run(["SET", `makes:${dayIn(now())}:${visitor}`, 1, "NX", "EX", KEEP_SECONDS]);
      return taken === "OK";
    },
    async keep(form: MadeForm): Promise<string> {
      const madeId = randomUUID();
      await redis.run(["SET", keyOf(madeId), JSON.stringify(form), "EX", KEEP_SECONDS]);
      return madeId;
    },
    async read(madeId: string): Promise<MadeForm | null> {
      const [found] = await redis.run(["GET", keyOf(madeId)]);
      return typeof found === "string" ? madeFormSchema.parse(JSON.parse(found)) : null;
    },
  };
}
