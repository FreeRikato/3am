import { z } from "zod";
import { actionSchema } from "./form";
import { teammateSchema } from "./talk";

const turn = z.int().nonnegative();

const scoreEventSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("orders_saved"), turn, count: z.int().positive() }),
  z.strictObject({ kind: z.enum(["app_back", "cause_found", "risky_move", "evidence_lost"]), turn }),
]);

export const gameStateSchema = z.strictObject({
  version: z.literal(1),
  callId: z.string().min(1),
  levelId: z.string().min(1),
  turn,
  part: z.union([z.literal(1), z.literal(2)]),
  disk: z.strictObject({
    sizeGb: z.number().positive(),
    logsGb: z.number().nonnegative(),
    otherGb: z.number().nonnegative(),
  }),
  settings: z.strictObject({ debugLogging: z.boolean() }),
  pendingYes: actionSchema.nullable(),
  talk: z.array(z.strictObject({ who: z.enum(["player", ...teammateSchema.options]), text: z.string() })),
  clock: z.strictObject({ elapsedSeconds: z.number().nonnegative() }),
  scoreEvents: z.array(scoreEventSchema),
});
export type GameState = z.infer<typeof gameStateSchema>;
