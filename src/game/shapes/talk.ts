import { z } from "zod";

export const teammateSchema = z.enum(["karthik", "selvam", "divya"]);
export type Teammate = z.infer<typeof teammateSchema>;

export const languageSchema = z.enum(["tamil", "hindi", "english"]);
export type Language = z.infer<typeof languageSchema>;

export const speakerSchema = z.enum([...teammateSchema.options, "customer"]);
export type Speaker = z.infer<typeof speakerSchema>;

export const noteLanguageSchema = z.enum(["telugu", "bengali", "marathi"]);
export type NoteLanguage = z.infer<typeof noteLanguageSchema>;

export const spokenLanguageSchema = z.enum([...languageSchema.options, ...noteLanguageSchema.options]);
export type SpokenLanguage = z.infer<typeof spokenLanguageSchema>;

export const languageOf = ({ who, language }: { readonly who: Teammate; readonly language: Language }): Language =>
  who === "karthik" ? "english" : who === "divya" ? "hindi" : language;

export type SpokenLine = { readonly text: string; readonly subtitle: string };
