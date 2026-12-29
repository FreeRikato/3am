import type { Language } from "@/game/shapes";

export type Words = { readonly text: string; readonly code: "ta-IN" | "hi-IN" | "en-IN"; readonly voiceId: string };
export type Band = { readonly label: string; readonly text: string; readonly code?: Words["code"]; readonly english?: string };
export type Turn = Words & { readonly english: string; readonly pretend: string; readonly then: "answer" | "sure" | "rings again" | "ended" };
export type Card = { readonly name: string; readonly lines: readonly { readonly size: "big" | "small" | "job"; readonly text: string }[]; readonly narrator: string };

const PLAYERS = {
  tamil: { code: "ta-IN", voiceId: "vijay_ta_narration" },
  hindi: { code: "hi-IN", voiceId: "ishita_enhi_companion" },
  english: { code: "en-IN", voiceId: "simran_enhi_companion" },
} as const satisfies Partial<Record<Language, Omit<Words, "text">>>;
export type Spoken = keyof typeof PLAYERS;
export const LANGUAGES: Record<Spoken, { readonly name: string; readonly choice: string }> = {
  tamil: { name: "Tamil", choice: "தமிழ்" },
  hindi: { name: "Hindi", choice: "हिन्दी" },
  english: { name: "English", choice: "English" },
};

const YES: Turn = { ...PLAYERS.tamil, text: "ஆமா, பண்ணு.", english: "Yes, do it.", pretend: "yes", then: "answer" };

export const TURNS = {
  space: { ...PLAYERS.tamil, text: "எது இவ்ளோ space எடுக்குது?", english: "What is taking up so much space?", pretend: "what is taking the space", then: "answer" },
  notes: { ...PLAYERS.english, text: "Divya, what are the customers saying?", english: "", pretend: "what are customers saying", then: "answer" },
  keep: { ...PLAYERS.hindi, text: "पुराने logs delete करो, last चार घंटे के रखो।", english: "Delete the old logs, keep the last four hours.", pretend: "delete the logs older than 4 hours", then: "sure" },
  onlyLogs: { ...PLAYERS.tamil, text: "பழைய logs delete பண்ணு.", english: "Delete the old logs.", pretend: "delete the old logs", then: "sure" },
  yesTooEarly: { ...YES, then: "rings again" },
  wholeFix: { ...PLAYERS.tamil, text: "Debug logging off பண்ணு, அப்புறம் பழைய logs delete பண்ணு.", english: "Turn off debug logging, then delete the old logs.", pretend: "turn debug off, then delete the old logs", then: "sure" },
  yesAtLast: { ...YES, then: "ended" },
} as const satisfies Record<string, Turn>;

const NARRATOR = "dev_en_conversational";
export const narration = (text: string): Words => ({ text, code: "en-IN", voiceId: NARRATOR });

export const PROBLEM: Card = {
  name: "problem",
  lines: [
    { size: "big", text: "Most developers handle their first outage during a real one." },
    { size: "small", text: "In the middle of the night, with customers waiting, and nowhere safe to practise." },
  ],
  narrator: "Most developers handle their first outage during a real one. In the middle of the night, with customers waiting, and nowhere safe to practise. So here is a practice call.",
};

export const CLOSING: Card = {
  name: "closing",
  lines: [
    { size: "big", text: "3 AM, built with Sarvam AI" },
    { size: "job", text: "Saaras|hears you, in the mix of languages you really speak" },
    { size: "job", text: "Sarvam 105B|plays the team and works out what you meant" },
    { size: "job", text: "Bulbul|speaks for the team, and for the player in this video" },
    { size: "small", text: "github.com/FreeRikato/3am" },
  ],
  narrator: "Saaras hears you. Sarvam 105B plays the team. Bulbul gives them their voices.",
};

export const BANDS = {
  ring: { label: "2:47 AM", text: "Your phone rings. The shop’s app is down.", english: "Your team is on the call. You fix it by talking." },
  opening: { label: "You pick up", text: "Nobody can place an order.", english: "Nothing to click, no choices to pick from. You say what you would really say." },
  ringsAgain: { label: "A wrong move", text: "The logs are gone, but the cause is still there.", english: "The disk is filling up again, so the phone rings again." },
  oneStar: { label: "Hang up now, and it is one star", text: "Rewind: go back to any turn and try again.", english: "Here, to just before the logs were deleted. The call goes on live from there." },
  ending: { label: "Three stars", text: "The cause is off, and the recent logs are safe.", english: "The game’s code works out the stars, the report and the skill card. The AI does not." },
} as const satisfies Record<string, Band>;

export const bandFor = ({ text, english, code }: Turn, language: Spoken): Band => ({ label: `You say, in ${LANGUAGES[language].name}`, text, code, english });
