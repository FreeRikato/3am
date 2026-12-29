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

const translations: Record<MoreLanguage, Readonly<Record<string, string>>> = { telugu, kannada, malayalam, bengali, marathi, gujarati, punjabi, odia };

export const hintIn = (words: Words, language: Language): string =>
  isMainLanguage(language) ? words[language] : (translations[language][words.english] ?? words.english);
