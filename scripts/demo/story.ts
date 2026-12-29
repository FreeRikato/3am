import teluguHints from "@/components/call/hint-words/telugu.json";
import { LANGUAGES } from "@/components/call/language";
import { STEPS } from "@/components/call/next-step";
import { stories } from "@/levels/stories";
import type { Language } from "@/game/shapes";

export type Words = { readonly text: string; readonly code: "ta-IN" | "hi-IN" | "en-IN" | "te-IN"; readonly voiceId: string };
export type Band = { readonly label: string; readonly text: string; readonly code?: Words["code"]; readonly english?: string };
export type Turn = Words & { readonly english: string; readonly pretend: string; readonly then: "answer" | "sure" | "rings again" | "ended" };
export type Card = { readonly name: string; readonly lines: readonly { readonly size: "big" | "small" | "job"; readonly text: string }[]; readonly narrator: string };

const PLAYERS = {
  tamil: { code: "ta-IN", voiceId: "vijay_ta_narration" },
  hindi: { code: "hi-IN", voiceId: "ishita_enhi_companion" },
  english: { code: "en-IN", voiceId: "simran_enhi_companion" },
  telugu: { code: "te-IN", voiceId: "vijay_ta_narration" },
} as const satisfies Partial<Record<Language, Omit<Words, "text">>>;
export type Spoken = keyof typeof PLAYERS;
const ENGLISH_NAMES: Record<Spoken, string> = { tamil: "Tamil", hindi: "Hindi", english: "English", telugu: "Telugu" };

export const NEW_NAME = { who: "divya", name: "Meena" } as const;

const YES: Turn = { ...PLAYERS.tamil, text: "ஆமா, பண்ணு.", english: "Yes, do it.", pretend: "yes", then: "answer" };
const CAUSE = { english: STEPS.findCause.say.english, pretend: "what is writing so many logs", then: "answer" } as const;

export const TURNS = {
  space: { ...PLAYERS.tamil, text: "எது இவ்ளோ space எடுக்குது?", english: "What is taking up so much space?", pretend: "what is taking the space", then: "answer" },
  errors: { ...PLAYERS.english, text: "How many errors are in the app log?", english: "", pretend: "how many errors", then: "answer" },
  keep: { ...PLAYERS.hindi, text: "पुराने logs delete करो, last चार घंटे के रखो।", english: "Delete the old logs, keep the last four hours.", pretend: "delete the logs older than 4 hours", then: "sure" },
  causeInTelugu: { ...PLAYERS.telugu, ...CAUSE, text: teluguHints[STEPS.findCause.say.english] },
  onlyLogs: { ...PLAYERS.tamil, text: "பழைய logs delete பண்ணு.", english: "Delete the old logs.", pretend: "delete the old logs", then: "sure" },
  yesTooEarly: { ...YES, then: "rings again" },
  cause: { ...PLAYERS.tamil, ...CAUSE, text: STEPS.findCause.say.tamil },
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
  rename: { label: "Name your team", text: `Divya is now ${NEW_NAME.name}.`, english: `Use the names of people you work with, and speak any of ${LANGUAGES.length} languages.` },
  opening: { label: "You pick up", text: "Nobody can place an order.", english: "No commands to type, no choices to pick from. You say what you would really say." },
  levels: { label: "Three problems to solve", text: "A full disk, a stuck app, and double charges.", english: "Pick one, let AI make a new one, or bring your own outage." },
  ringsAgain: { label: "A wrong move", text: "The old logs are gone, but the cause is still there.", english: "The disk is filling up again, so the phone rings again." },
  oneStar: { label: "Hang up now, and it is one star", text: "Rewind: go back to any turn and try again.", english: "Here, to just before the logs were deleted. The call goes on live from there." },
  ending: { label: "Three stars", text: "The cause is off, and the recent logs are safe.", english: "The game’s code works out the stars, the report and the skill card. The AI does not." },
} as const satisfies Record<string, Band>;

export const bandFor = ({ text, english, code }: Turn, language: Spoken): Band => ({ label: `You say, in ${ENGLISH_NAMES[language]}`, text, code, english });

export const LEVEL_SCREENS = [
  { name: "level-2", choice: stories["level-2"].screen.choice, ask: "Show me the connections graph", band: { label: "Level 2", text: "The app loads forever.", english: "Every database connection is taken. Restarting only hides it for a few minutes." } },
  { name: "level-3", choice: stories["level-3"].screen.choice, ask: "Show the payments", band: { label: "Level 3", text: "Customers are charged twice.", english: "The app charges again without checking the first payment." } },
] as const;

const VOICE_OVERS: Readonly<Record<string, string>> = {
  levels: "There are three problems to solve. A full disk.",
  "level-2": "An app that never loads.",
  "level-3": "And customers who are charged twice.",
  "one-star": "Rewind. Go back to any turn, and try again.",
  ending: "Three stars. The game's own code works out the score, the report and the skill card. Then share it, or join the leaderboard.",
};
export const voiceOverFor = (name: string): Words | null => {
  const text = VOICE_OVERS[name];
  return text ? narration(text) : null;
};

export const ORDER = [
  "ring", "levels", "level-2", "level-3", "rename", "opening", "space", "space-answer", "hindi", "hindi-answer", "english", "english-answer", "telugu", "telugu-answer",
  "only-logs", "yes-too-early", "yes-too-early-answer", "rings-again", "one-star", "rewind", "whole-fix", "yes-at-last", "yes-at-last-answer", "ending",
] as const;
export const RECORDED_AFRESH: ReadonlySet<string> = new Set(["ring", "levels", "level-2", "level-3", "rename", "rings-again", "ending"]);
