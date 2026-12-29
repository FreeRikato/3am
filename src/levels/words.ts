import { isMainLanguage, languageSchema, type Language, type MoreLanguage } from "@/game/shapes/talk";
import telugu from "./translations/telugu.json";
import kannada from "./translations/kannada.json";
import malayalam from "./translations/malayalam.json";
import bengali from "./translations/bengali.json";
import marathi from "./translations/marathi.json";
import gujarati from "./translations/gujarati.json";
import punjabi from "./translations/punjabi.json";
import odia from "./translations/odia.json";
import teluguStories from "./story-translations/telugu.json";
import kannadaStories from "./story-translations/kannada.json";
import malayalamStories from "./story-translations/malayalam.json";
import bengaliStories from "./story-translations/bengali.json";
import marathiStories from "./story-translations/marathi.json";
import gujaratiStories from "./story-translations/gujarati.json";
import punjabiStories from "./story-translations/punjabi.json";
import odiaStories from "./story-translations/odia.json";

export type Words = { readonly tamil: string; readonly hindi: string; readonly english: string };

const translations: Record<MoreLanguage, Readonly<Record<string, string>>> = {
  telugu: { ...teluguStories, ...telugu },
  kannada: { ...kannadaStories, ...kannada },
  malayalam: { ...malayalamStories, ...malayalam },
  bengali: { ...bengaliStories, ...bengali },
  marathi: { ...marathiStories, ...marathi },
  gujarati: { ...gujaratiStories, ...gujarati },
  punjabi: { ...punjabiStories, ...punjabi },
  odia: { ...odiaStories, ...odia },
};

export function inLanguage(words: Words, language: Language): string {
  return isMainLanguage(language) ? words[language] : (translations[language][words.english] ?? words.english);
}

const everyLanguage = (words: Words) => Object.fromEntries(languageSchema.options.map((language) => [language, inLanguage(words, language)]));

export const inEveryLanguage = (lines: Readonly<Record<string, Words>>) => Object.fromEntries(Object.entries(lines).map(([id, words]) => [id, everyLanguage(words)]));
