import type { Language } from "@/game/shapes";

export const LANGUAGES: readonly { readonly id: Language; readonly name: string; readonly code: string; readonly english: string }[] = [
  { id: "tamil", name: "தமிழ்", code: "ta", english: "Tamil" },
  { id: "hindi", name: "हिन्दी", code: "hi", english: "Hindi" },
  { id: "english", name: "English", code: "en", english: "English" },
  { id: "telugu", name: "తెలుగు", code: "te", english: "Telugu" },
  { id: "kannada", name: "ಕನ್ನಡ", code: "kn", english: "Kannada" },
  { id: "malayalam", name: "മലയാളം", code: "ml", english: "Malayalam" },
  { id: "bengali", name: "বাংলা", code: "bn", english: "Bengali" },
  { id: "marathi", name: "मराठी", code: "mr", english: "Marathi" },
  { id: "gujarati", name: "ગુજરાતી", code: "gu", english: "Gujarati" },
  { id: "punjabi", name: "ਪੰਜਾਬੀ", code: "pa", english: "Punjabi" },
  { id: "odia", name: "ଓଡ଼ିଆ", code: "or", english: "Odia" },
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
