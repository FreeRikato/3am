import { z } from "zod";

export const teammateSchema = z.enum(["karthik", "selvam", "divya"]);
export type Teammate = z.infer<typeof teammateSchema>;

export const languageSchema = z.enum(["tamil", "hindi", "english"]);
export type Language = z.infer<typeof languageSchema>;

export type SpokenLine = { readonly text: string; readonly subtitle: string };
