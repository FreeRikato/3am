import "server-only";
import { z } from "zod";
import { CapReachedError, type Purse } from "@/game/sarvam/purse";
import { shippedLines } from "@/game/sarvam/saved";
import { dayIn, RUPEES_IN_TOTAL, RUPEES_PER_DAY } from "./limits";
import type { Redis } from "./redis";

const DAY_KEPT_SECONDS = 3 * 24 * 60 * 60;
const TOTAL = "spent:total";
const MICRO = 1_000_000;
const sumsSchema = z.tuple([z.coerce.number(), z.coerce.number()]).rest(z.unknown());

export type SharedPurse = Purse & { hasRoomFor(rupees: number): Promise<boolean> };

export function createSharedPurse({ redis, now = Date.now }: { readonly redis: Redis; readonly now?: () => number }): SharedPurse {
  const today = () => `spent:${dayIn(now())}`;
  const isOver = (day: number, total: number) => day > RUPEES_PER_DAY * MICRO || total > RUPEES_IN_TOTAL * MICRO;
  const add = async (day: string, micros: number) =>
    sumsSchema.parse(await redis.run(["INCRBY", day, micros], ["INCRBY", TOTAL, micros], ["EXPIRE", day, DAY_KEPT_SECONDS]));

  return {
    saved: shippedLines,
    async hasRoomFor(rupees) {
      const [day, total] = sumsSchema.parse(await redis.run(["GET", today()], ["GET", TOTAL]));
      return !isOver(day + rupees * MICRO, total + rupees * MICRO);
    },
    async reserve(_, rupees) {
      const day = today();
      const reserved = Math.ceil(rupees * MICRO);
      const [spentToday, spentInTotal] = await add(day, reserved);
      if (isOver(spentToday, spentInTotal)) {
        await add(day, -reserved);
        throw new CapReachedError("The money for Sarvam is used up");
      }
      return {
        settle: async (actual) => {
          await add(day, Math.ceil(actual * MICRO) - reserved).catch(() => undefined);
        },
      };
    },
  };
}
