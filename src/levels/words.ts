import type { Language } from "@/game/shapes";

export type Words = { readonly tamil: string; readonly hindi: string; readonly english: string };

export const inLanguage = (words: Words, language: Language): string => words[language];
