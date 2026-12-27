import "server-only";
import type { Sarvam } from "@/game/sarvam/client";
import { languageOf, type Language, type Sound, type SpokenLine, type Teammate } from "@/game/shapes";

export type Hearing = {
  readonly audio: Uint8Array<ArrayBuffer>;
  readonly seconds: number;
  readonly language: Language;
  readonly pretendText?: string;
  readonly signal?: AbortSignal;
};
export type Speaking = { readonly who: Teammate; readonly text: string; readonly language: Language; readonly signal?: AbortSignal };

export interface Voice {
  hear(input: Hearing): Promise<string>;
  speak(input: Speaking): Promise<Sound | null>;
  saved(input: Speaking): Sound | null;
}

const LANGUAGE_CODES: Record<Language, string> = { tamil: "ta-IN", hindi: "hi-IN", english: "en-IN" };
const VOICES = {
  karthik: { voiceId: "shubh_en_narration_gentle", pace: 1 },
  selvam: { voiceId: "gokul_ta_narration", pace: 1.1 },
  divya: { voiceId: "shalini_enhi_companion", pace: 1.1 },
} as const satisfies Record<Teammate, object>;

export const waitingLines: Record<Language, readonly SpokenLine[]> = {
  tamil: [
    { text: "ஒரு நிமிஷம், பாக்குறேன்.", subtitle: "One minute, let me look." },
    { text: "ம்ம், இரு.", subtitle: "Hmm, wait." },
    { text: "சரி, ஒரு second.", subtitle: "Okay, one second." },
    { text: "இரு, பாக்கலாம்.", subtitle: "Hold on, let's see." },
  ],
  hindi: [
    { text: "एक मिनट, देखता हूँ।", subtitle: "One minute, let me look." },
    { text: "हम्म, रुको।", subtitle: "Hmm, wait." },
    { text: "अच्छा, एक second.", subtitle: "Okay, one second." },
    { text: "रुको, देखते हैं।", subtitle: "Hold on, let's see." },
  ],
  english: [
    { text: "One minute, let me look.", subtitle: "One minute, let me look." },
    { text: "Hmm, wait.", subtitle: "Hmm, wait." },
    { text: "Okay, one second.", subtitle: "Okay, one second." },
    { text: "Hold on, let's see.", subtitle: "Hold on, let's see." },
  ],
};

const TEAM_WAITING_LINES: readonly (SpokenLine & { readonly who: Teammate })[] = [
  { who: "karthik", text: "Hmm, one second.", subtitle: "Hmm, one second." },
  { who: "karthik", text: "Right, hold on.", subtitle: "Right, hold on." },
  { who: "divya", text: "हाँ, एक second.", subtitle: "Yeah, one second." },
  { who: "divya", text: "अच्छा, रुको।", subtitle: "Okay, wait." },
];

const RESTARTING: Record<Language, SpokenLine> = {
  tamil: { text: "Restart பண்றேன்...", subtitle: "Restarting it..." },
  hindi: { text: "Restart कर रहा हूँ...", subtitle: "Restarting it..." },
  english: { text: "Restarting it...", subtitle: "Restarting it..." },
};

const LONG_WAIT_LINES: readonly (SpokenLine & { readonly who: Teammate })[] = [
  { who: "karthik", text: "I'm still here.", subtitle: "I'm still here." },
  { who: "divya", text: "मेरी side अभी भी कुछ नहीं।", subtitle: "Still nothing on my side." },
];

export const waitingLinesIn = (language: Language) =>
  [
    ...waitingLines[language].map((line) => ({ ...line, who: "selvam" as const, when: "first" as const })),
    ...TEAM_WAITING_LINES.map((line) => ({ ...line, when: "first" as const })),
    { ...RESTARTING[language], who: "selvam" as const, when: "restarting" as const },
    ...LONG_WAIT_LINES.map((line) => ({ ...line, when: "long_wait" as const })),
  ].map((line) => ({
    ...line,
    spokenIn: languageOf({ who: line.who, language }),
  }));

export function createSarvamVoice(sarvam: Pick<Sarvam, "hear" | "speak" | "savedLine">): Voice {
  const lineFor = ({ who, text, language, signal }: Speaking) => ({ text, signal, language: LANGUAGE_CODES[languageOf({ who, language })], ...VOICES[who] });
  return {
    hear: ({ audio, seconds, language, signal }) => sarvam.hear({ audio, seconds, signal, language: LANGUAGE_CODES[language] }),
    speak: (line) => sarvam.speak(lineFor(line)),
    saved: (line) => sarvam.savedLine(lineFor(line)),
  };
}

export const silentVoice: Voice = { hear: async () => "", speak: async () => null, saved: () => null };
