import { z } from "zod";

export const teammateSchema = z.enum(["karthik", "selvam", "divya"]);
export type Teammate = z.infer<typeof teammateSchema>;

export const teammateLineSchema = z.strictObject({
  who: teammateSchema,
  text: z.string().min(1),
});

export const languageSchema = z.enum(["tamil", "hindi", "english"]);
export type Language = z.infer<typeof languageSchema>;

export type SpokenLine = { readonly text: string; readonly subtitle: string };
