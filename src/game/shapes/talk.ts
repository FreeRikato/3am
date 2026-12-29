import { z } from "zod";

export const teammateSchema = z.enum(["karthik", "selvam", "divya"]);
export type Teammate = z.infer<typeof teammateSchema>;

export const MAIN_LANGUAGES = ["tamil", "hindi", "english"] as const;
export const MORE_LANGUAGES = ["telugu", "kannada", "malayalam", "bengali", "marathi", "gujarati", "punjabi", "odia"] as const;
export type MainLanguage = (typeof MAIN_LANGUAGES)[number];
export type MoreLanguage = (typeof MORE_LANGUAGES)[number];

export const languageSchema = z.enum([...MAIN_LANGUAGES, ...MORE_LANGUAGES]);
export type Language = z.infer<typeof languageSchema>;

export const isMainLanguage = (language: Language): language is MainLanguage => MAIN_LANGUAGES.some((main) => main === language);

export const SCRIPT_OF: Record<Language, RegExp> = {
  tamil: /\p{Script=Tamil}/u,
  hindi: /\p{Script=Devanagari}/u,
  english: /\p{Script=Latin}/u,
  telugu: /\p{Script=Telugu}/u,
  kannada: /\p{Script=Kannada}/u,
  malayalam: /\p{Script=Malayalam}/u,
  bengali: /\p{Script=Bengali}/u,
  marathi: /\p{Script=Devanagari}/u,
  gujarati: /\p{Script=Gujarati}/u,
  punjabi: /\p{Script=Gurmukhi}/u,
  odia: /\p{Script=Oriya}/u,
};

export const speakerSchema = z.enum([...teammateSchema.options, "customer"]);
export type Speaker = z.infer<typeof speakerSchema>;

export const noteLanguageSchema = z.enum(["telugu", "bengali", "marathi"]);
export type NoteLanguage = z.infer<typeof noteLanguageSchema>;

export const spokenLanguageSchema = languageSchema;
export type SpokenLanguage = Language;

export const languageOf = ({ who, language }: { readonly who: Teammate; readonly language: Language }): Language =>
  who === "karthik" ? "english" : who === "divya" ? "hindi" : language;

export type SpokenLine = { readonly text: string; readonly subtitle: string };
