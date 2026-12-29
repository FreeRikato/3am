import type { Language } from "@/game/shapes";

export const LANGUAGES: readonly { readonly id: Language; readonly name: string; readonly code: string }[] = [
  { id: "tamil", name: "தமிழ்", code: "ta" },
  { id: "hindi", name: "हिन्दी", code: "hi" },
  { id: "english", name: "English", code: "en" },
  { id: "telugu", name: "తెలుగు", code: "te" },
  { id: "kannada", name: "ಕನ್ನಡ", code: "kn" },
  { id: "malayalam", name: "മലയാളം", code: "ml" },
  { id: "bengali", name: "বাংলা", code: "bn" },
  { id: "marathi", name: "मराठी", code: "mr" },
  { id: "gujarati", name: "ગુજરાતી", code: "gu" },
  { id: "punjabi", name: "ਪੰਜਾਬੀ", code: "pa" },
  { id: "odia", name: "ଓଡ଼ିଆ", code: "or" },
];

export const LANGUAGE_CODES: Record<Language, string> = {
  tamil: "ta",
  hindi: "hi",
  english: "en",
  telugu: "te",
  kannada: "kn",
  malayalam: "ml",
  bengali: "bn",
  marathi: "mr",
  gujarati: "gu",
  punjabi: "pa",
  odia: "or",
};
