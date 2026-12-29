import { z } from "zod";

export const levelIdSchema = z.enum(["level-1", "level-2", "level-3"]);
export type LevelId = z.infer<typeof levelIdSchema>;

const id = z.string().min(1);
export const storyStateSchema = z.strictObject({
  facts: z.array(id),
  meter: z.number().nonnegative(),
  readings: z.array(z.strictObject({ elapsedSeconds: z.number(), value: z.number().nonnegative() })),
  waiting: z.array(id),
  offered: id.nullable(),
  done: z.array(z.strictObject({ turn: z.int().nonnegative(), step: id })),
});
export type StoryState = z.infer<typeof storyStateSchema>;
