import "server-only";
import type { Sarvam } from "@/game/sarvam/client";
import { inLanguage } from "@/levels/words";
import { RESTARTING, WAITING } from "./phrases";
import { languageOf, type Language, type Sound, type SpokenLine, type Teammate } from "@/game/shapes";

export type Hearing = {
  readonly audio: Uint8Array<ArrayBuffer>;
  readonly seconds: number;
  readonly language: Language;
  readonly names?: readonly string[];
  readonly pretendText?: string;
  readonly signal?: AbortSignal;
};
export type Speaking = { readonly who: Teammate; readonly text: string; readonly language: Language; readonly signal?: AbortSignal };

export interface Voice {
  hear(input: Hearing): Promise<string>;
  speak(input: Speaking): Promise<Sound | null>;
  saved(input: Speaking): Sound | null;
}

const LANGUAGE_CODES: Record<Language, string> = {
  tamil: "ta-IN",
  hindi: "hi-IN",
  english: "en-IN",
  telugu: "te-IN",
  kannada: "kn-IN",
  malayalam: "ml-IN",
  bengali: "bn-IN",
  marathi: "mr-IN",
  gujarati: "gu-IN",
  punjabi: "pa-IN",
  odia: "od-IN",
};
const VOICES = {
  karthik: { voiceId: "shubh_en_narration_gentle", pace: 1 },
  selvam: { voiceId: "gokul_ta_narration", pace: 1.1 },
  divya: { voiceId: "shalini_enhi_companion", pace: 1.1 },
} as const satisfies Record<Teammate, object>;

export const waitingLines = (language: Language): readonly SpokenLine[] => WAITING.map((words) => ({ text: inLanguage(words, language), subtitle: words.english }));

const TEAM_WAITING_LINES: readonly (SpokenLine & { readonly who: Teammate })[] = [
  { who: "karthik", text: "Hmm, one second.", subtitle: "Hmm, one second." },
  { who: "karthik", text: "Right, hold on.", subtitle: "Right, hold on." },
  { who: "divya", text: "हाँ, एक second.", subtitle: "Yeah, one second." },
  { who: "divya", text: "अच्छा, रुको।", subtitle: "Okay, wait." },
];

const LONG_WAIT_LINES: readonly (SpokenLine & { readonly who: Teammate })[] = [
  { who: "karthik", text: "I'm still here.", subtitle: "I'm still here." },
  { who: "divya", text: "मेरी side अभी भी कुछ नहीं।", subtitle: "Still nothing on my side." },
];

export const waitingLinesIn = (language: Language) =>
  [
    ...waitingLines(language).map((line) => ({ ...line, who: "selvam" as const, when: "first" as const })),
    ...TEAM_WAITING_LINES.map((line) => ({ ...line, when: "first" as const })),
    { text: inLanguage(RESTARTING, language), subtitle: RESTARTING.english, who: "selvam" as const, when: "restarting" as const },
    ...LONG_WAIT_LINES.map((line) => ({ ...line, when: "long_wait" as const })),
  ].map((line) => ({
    ...line,
    spokenIn: languageOf({ who: line.who, language }),
  }));

export function createSarvamVoice(sarvam: Pick<Sarvam, "hear" | "speak" | "savedLine">): Voice {
  const lineFor = ({ who, text, language, signal }: Speaking) => ({ text, signal, language: LANGUAGE_CODES[languageOf({ who, language })], ...VOICES[who] });
  return {
    hear: ({ audio, seconds, language, names, signal }) => sarvam.hear({ audio, seconds, names, signal, language: LANGUAGE_CODES[language] }),
    speak: (line) => sarvam.speak(lineFor(line)),
    saved: (line) => sarvam.savedLine(lineFor(line)),
  };
}

export const silentVoice: Voice = { hear: async () => "", speak: async () => null, saved: () => null };
