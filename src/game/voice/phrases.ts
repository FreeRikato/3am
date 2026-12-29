import type { Words } from "@/levels/words";

export const WAITING: readonly Words[] = [
  { tamil: "ஒரு நிமிஷம், பாக்குறேன்.", hindi: "एक मिनट, देखता हूँ।", english: "One minute, let me look." },
  { tamil: "ம்ம், இரு.", hindi: "हम्म, रुको।", english: "Hmm, wait." },
  { tamil: "சரி, ஒரு second.", hindi: "अच्छा, एक second.", english: "Okay, one second." },
  { tamil: "இரு, பாக்கலாம்.", hindi: "रुको, देखते हैं।", english: "Hold on, let's see." },
];

export const RESTARTING: Words = { tamil: "Restart பண்றேன்...", hindi: "Restart कर रहा हूँ...", english: "Restarting it..." };

export const spokenPhrases: readonly Words[] = [...WAITING, RESTARTING];
