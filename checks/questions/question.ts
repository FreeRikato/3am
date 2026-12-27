import { z } from "zod";
import { actionNames, languageSchema } from "@/game/shapes";

export const questionSchema = z.strictObject({
  text: z.string().min(1),
  language: languageSchema,
  when: z.enum(["start", "fixed", "climbing"]),
  runs: z.enum(actionNames),
  answers: z.instanceof(RegExp),
  countsErrors: z.boolean().optional(),
  avoids: z.instanceof(RegExp).nullable(),
});
export type Question = z.infer<typeof questionSchema>;
