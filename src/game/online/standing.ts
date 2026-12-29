import { z } from "zod";

const rowSchema = z.strictObject({ place: z.int().positive(), nickname: z.string(), points: z.int().nonnegative(), isYou: z.boolean() });
const boardSchema = z.strictObject({ top: z.array(rowSchema), you: rowSchema.nullable() });

export const standingSchema = z.strictObject({
  level: boardSchema,
  tonight: boardSchema.nullable(),
  streak: z.int().nonnegative(),
  mayEnter: z.boolean(),
  beat: z.string().nullable(),
});
export type Row = z.infer<typeof rowSchema>;
export type BoardRows = z.infer<typeof boardSchema>;
export type Standing = z.infer<typeof standingSchema>;

export const challengeSchema = z.strictObject({ nickname: z.string(), points: z.int().positive(), levelId: z.string().min(1) });
export type Challenge = z.infer<typeof challengeSchema>;

export const tonightSchema = z.strictObject({ levelId: z.string().min(1), streak: z.int().nonnegative() });
export type Tonight = z.infer<typeof tonightSchema>;

export const refusalSchema = z.object({ message: z.string().min(1) });
