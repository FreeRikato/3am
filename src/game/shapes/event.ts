import { z } from "zod";
import { gameStateSchema } from "./state";
import { teammateSchema } from "./talk";

const ids = {
  version: z.literal(1),
  callId: z.string().min(1),
  turn: z.int().nonnegative(),
};

export const gameEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ ...ids, type: z.literal("heard"), text: z.string() }),
  z.strictObject({ ...ids, type: z.literal("screen"), command: z.string(), output: z.string() }),
  z.strictObject({
    ...ids,
    type: z.literal("line"),
    who: teammateSchema,
    text: z.string().min(1),
    subtitle: z.string().min(1),
  }),
  z.strictObject({ ...ids, type: z.literal("state"), state: gameStateSchema }),
  z.strictObject({
    ...ids,
    type: z.literal("ended"),
    outcome: z.enum(["second_call", "won", "lost", "hung_up"]),
  }),
  z.strictObject({ ...ids, type: z.literal("error"), message: z.string().min(1) }),
]);
export type GameEvent = z.infer<typeof gameEventSchema>;
