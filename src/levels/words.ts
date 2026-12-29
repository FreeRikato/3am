import { isMainLanguage, languageSchema, type Language, type MoreLanguage } from "@/game/shapes/talk";
import telugu from "./translations/telugu.json";
import kannada from "./translations/kannada.json";
import malayalam from "./translations/malayalam.json";
import bengali from "./translations/bengali.json";
import marathi from "./translations/marathi.json";
import gujarati from "./translations/gujarati.json";
import punjabi from "./translations/punjabi.json";
import odia from "./translations/odia.json";

export type Words = { readonly tamil: string; readonly hindi: string; readonly english: string };

const translations: Record<MoreLanguage, Readonly<Record<string, string>>> = { telugu, kannada, malayalam, bengali, marathi, gujarati, punjabi, odia };

export function inLanguage(words: Words, language: Language): string {
  return isMainLanguage(language) ? words[language] : (translations[language][words.english] ?? words.english);
}

const everyLanguage = (words: Words) => Object.fromEntries(languageSchema.options.map((language) => [language, inLanguage(words, language)]));

export const inEveryLanguage = (lines: Readonly<Record<string, Words>>) => Object.fromEntries(Object.entries(lines).map(([id, words]) => [id, everyLanguage(words)]));
