import { isMainLanguage, type Language, type MoreLanguage } from "@/game/shapes/talk";
import type { Words } from "@/levels/words";
import telugu from "./hint-words/telugu.json";
import kannada from "./hint-words/kannada.json";
import malayalam from "./hint-words/malayalam.json";
import bengali from "./hint-words/bengali.json";
import marathi from "./hint-words/marathi.json";
import gujarati from "./hint-words/gujarati.json";
import punjabi from "./hint-words/punjabi.json";
import odia from "./hint-words/odia.json";
import teluguStories from "./story-hint-words/telugu.json";
import kannadaStories from "./story-hint-words/kannada.json";
import malayalamStories from "./story-hint-words/malayalam.json";
import bengaliStories from "./story-hint-words/bengali.json";
import marathiStories from "./story-hint-words/marathi.json";
import gujaratiStories from "./story-hint-words/gujarati.json";
import punjabiStories from "./story-hint-words/punjabi.json";
import odiaStories from "./story-hint-words/odia.json";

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

export const hintIn = (words: Words, language: Language): string =>
  isMainLanguage(language) ? words[language] : (translations[language][words.english] ?? words.english);
