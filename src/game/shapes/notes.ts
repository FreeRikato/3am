import { z } from "zod";
import { noteLanguageSchema } from "./talk";

export const noteSchema = z.enum(["pay_fails", "cart_kept", "app_retries"]);
export type NoteId = z.infer<typeof noteSchema>;

const words = z.string().min(1);
export const notesSchema = z.record(
  noteSchema,
  z.strictObject({ spokenIn: noteLanguageSchema, text: words, english: words, means: z.strictObject({ hindi: words, english: words }) }),
);
