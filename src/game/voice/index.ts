import "server-only";
import type { Sarvam } from "@/game/sarvam/client";
import type { Language, Sound, SpokenLine } from "@/game/shapes";

export type Hearing = {
  readonly audio: Uint8Array<ArrayBuffer>;
  readonly seconds: number;
  readonly language: Language;
  readonly pretendText?: string;
  readonly signal?: AbortSignal;
};
export type Speaking = { readonly text: string; readonly language: Language; readonly signal?: AbortSignal };

export interface Voice {
  hear(input: Hearing): Promise<string>;
  speak(input: Speaking): Promise<Sound | null>;
  saved(input: Speaking): Sound | null;
}

const LANGUAGE_CODES: Record<Language, string> = { tamil: "ta-IN", hindi: "hi-IN", english: "en-IN" };
const SELVAM = { voiceId: "gokul_ta_narration", pace: 1.1 } as const;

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

export function createSarvamVoice(sarvam: Pick<Sarvam, "hear" | "speak" | "savedLine">): Voice {
  const lineFor = ({ text, language, signal }: Speaking) => ({ text, signal, language: LANGUAGE_CODES[language], ...SELVAM });
  return {
    hear: ({ audio, seconds, language, signal }) => sarvam.hear({ audio, seconds, signal, language: LANGUAGE_CODES[language] }),
    speak: (line) => sarvam.speak(lineFor(line)),
    saved: (line) => sarvam.savedLine(lineFor(line)),
  };
}

export const silentVoice: Voice = { hear: async () => "", speak: async () => null, saved: () => null };
