import { z } from "zod";

export const didWellSchema = z.enum(["found_first", "first_call_fix", "error_first", "looked_first", "kept_logs", "orders_back", "picked_up"]);
export type DidWell = z.infer<typeof didWellSchema>;

export const missedSchema = z.enum([
  "hung_up_while_down",
  "evidence_lost",
  "cleared_blind",
  "left_it_on",
  "hung_up_early",
  "changed_first",
  "never_asked",
  "nothing",
]);
export type Missed = z.infer<typeof missedSchema>;

const words = z.string().min(1);
export const reportWordsSchema = z.strictObject({
  didWell: z.record(didWellSchema, words),
  missed: z.record(missedSchema, z.strictObject({ text: words, nextTime: words })),
});

export const reviewSchema = z.strictObject({
  rewound: z.boolean(),
  report: z.strictObject({
    fixedInMinutes: z.int().nonnegative().nullable(),
    whatBroke: words,
    didWell: words,
    missed: words,
    nextTime: words,
  }),
  skills: z.array(
    z.strictObject({ habit: z.enum(["look_first", "what_changed", "fix_safely", "explain"]), shown: z.enum(["yes", "no", "not_yet"]) }),
  ),
  moments: z.array(
    z.strictObject({
      turn: z.int().positive(),
      part: z.union([z.literal(1), z.literal(2)]),
      elapsedSeconds: z.number().nonnegative(),
      said: z.string().nullable(),
      hurtMost: z.boolean(),
    }),
  ),
});
export type Review = z.infer<typeof reviewSchema>;
