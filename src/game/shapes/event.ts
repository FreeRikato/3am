import { z } from "zod";
import { gameStateSchema, outcomeSchema } from "./state";
import { teammateSchema } from "./talk";

const ids = {
  version: z.literal(2),
  callId: z.string().min(1),
  turn: z.int().nonnegative(),
};

export const pageSchema = z.discriminatedUnion("page", [
  z.strictObject({ page: z.literal("shop"), ordersWorking: z.boolean(), message: z.string() }),
  z.strictObject({
    page: z.literal("graphs"),
    diskPercent: z.int().min(0).max(100),
    points: z.array(z.strictObject({ time: z.string(), diskPercent: z.int().min(0).max(100) })),
  }),
  z.strictObject({
    page: z.literal("releases"),
    releases: z.array(z.strictObject({ name: z.string(), when: z.string(), note: z.string(), live: z.boolean() })),
  }),
  z.strictObject({ page: z.literal("chat"), text: z.string() }),
]);
export type Page = z.infer<typeof pageSchema>;

export const gameEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ ...ids, type: z.literal("heard"), text: z.string() }),
  z.strictObject({
    ...ids,
    type: z.literal("screen"),
    command: z.string(),
    output: z.string(),
    page: pageSchema.nullable(),
  }),
  z.strictObject({
    ...ids,
    type: z.literal("line"),
    who: teammateSchema,
    text: z.string().min(1),
    subtitle: z.string().min(1),
  }),
  z.strictObject({ ...ids, type: z.literal("state"), state: gameStateSchema }),
  z.strictObject({ ...ids, type: z.literal("ended"), outcome: outcomeSchema }),
  z.strictObject({ ...ids, type: z.literal("error"), message: z.string().min(1) }),
]);
export type GameEvent = z.infer<typeof gameEventSchema>;
