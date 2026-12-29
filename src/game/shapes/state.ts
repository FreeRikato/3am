import { z } from "zod";
import { actionNames, actionSchema } from "./form";
import { madeFormSchema } from "./made";
import { teamNamesSchema } from "./names";
import { noteSchema } from "./notes";
import { storyStateSchema } from "./story";
import { languageSchema, speakerSchema, spokenLanguageSchema } from "./talk";

const turn = z.int().nonnegative();

export const outcomeSchema = z.enum(["second_call", "won", "lost", "hung_up"]);
export type Outcome = z.infer<typeof outcomeSchema>;

const scoreEventSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.enum(["orders_saved", "orders_after_call"]), turn, count: z.int().positive() }),
  z.strictObject({
    kind: z.enum([
      "app_back",
      "cause_found",
      "cause_fixed",
      "risky_move",
      "evidence_lost",
      "hung_up_while_down",
      "disk_full_again",
    ]),
    turn,
  }),
]);
export type ScoreEvent = z.infer<typeof scoreEventSchema>;

export const gameStateSchema = z.strictObject({
  version: z.literal(3),
  callId: z.string().min(1),
  levelId: z.string().min(1),
  language: languageSchema,
  names: teamNamesSchema.optional(),
  hints: z.boolean(),
  turn,
  part: z.union([z.literal(1), z.literal(2)]),
  outcome: outcomeSchema.nullable(),
  disk: z
    .strictObject({
      sizeGb: z.number().positive(),
      logsGb: z.number().nonnegative(),
      otherGb: z.number().nonnegative(),
    })
    .refine((disk) => disk.logsGb + disk.otherGb <= disk.sizeGb, "The files do not fit on the disk"),
  diskReadings: z.array(z.strictObject({ elapsedSeconds: z.number(), usedGb: z.number().nonnegative() })),
  settings: z.strictObject({ debugLogging: z.boolean(), releaseUndone: z.boolean() }),
  pendingYes: z.array(actionSchema),
  offered: actionSchema.nullable(),
  talk: z.array(z.strictObject({ who: z.enum(["player", ...speakerSchema.options]), spokenIn: spokenLanguageSchema.optional(), text: z.string(), subtitle: z.string().optional() })),
  done: z.array(z.strictObject({ turn, do: z.enum(actionNames) })),
  clock: z.strictObject({ elapsedSeconds: z.number().nonnegative() }),
  appStartedSeconds: z.number(),
  scoreEvents: z.array(scoreEventSchema),
  notes: z.strictObject({ offered: z.boolean(), played: z.array(noteSchema) }),
  update: z.strictObject({
    asked: z.boolean(),
    told: z.array(z.strictObject({ turn, clear: z.boolean(), tooEarly: z.boolean() })),
  }),
  rewoundFrom: z.strictObject({ callId: z.string().min(1), turn }).nullable(),
  story: storyStateSchema.optional(),
  made: madeFormSchema.optional(),
});
export type GameState = z.infer<typeof gameStateSchema>;
