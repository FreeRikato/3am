import { SCRIPT_OF } from "@/game/shapes/talk";
import { languageOf, languageSchema, type Language, type SpokenLine, type Teammate } from "@/game/shapes";
import { diskPercent, isFull, wholeGb } from "./disk";
import { NAME_OF } from "./names";
import { hasWon } from "./score";
import type { Now, Told } from "./types";

const PERCENT = /percent|per cent|%|சதவீதம்|சதவிகிதம்|பர்சன்ட்|प्रतिशत|परसेंट|फीसदी|फ़ीसदी/i;
const GIGABYTES = /GB\b|gigabytes?|ஜிபி|जीबी/i;
const UNIT = new RegExp(`${PERCENT.source}|${GIGABYTES.source}`, "gi");
const NUMBER = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${UNIT.source})?`, "gi");
const MAX_LINE = 320;

const westernDigits = (text: string): string =>
  text.replace(/[௦-௯]/g, (digit) => String(digit.charCodeAt(0) - 0x0be6)).replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966));

type Numbers = { readonly percent: Set<number>; readonly gb: Set<number>; readonly plain: Set<number> };

function numbersIn(text: string): Numbers {
  const found: Numbers = { percent: new Set(), gb: new Set(), plain: new Set() };
  for (const [, digits, unit = ""] of westernDigits(text).matchAll(NUMBER)) {
    const kind = unit === "" ? found.plain : PERCENT.test(unit) ? found.percent : found.gb;
    kind.add(Number(digits));
  }
  return found;
}

export function numbersMatchState({ state, line, facts = "" }: Now & { readonly line: string; readonly facts?: string }): boolean {
  const spoken = numbersIn(line);
  const known = numbersIn(facts);
  const { size, used, free, logs, other } = wholeGb(state);
  known.percent.add(diskPercent(state));
  for (const gb of [size, used, free, logs, other]) known.gb.add(gb);
  const anyKnown = new Set([...known.percent, ...known.gb, ...known.plain]);
  const unitsWithoutDigits = westernDigits(line).replace(NUMBER, "").match(UNIT);
  return (
    unitsWithoutDigits === null &&
    [...spoken.percent].every((one) => known.percent.has(one)) &&
    [...spoken.gb].every((one) => known.gb.has(one)) &&
    [...spoken.plain].every((one) => anyKnown.has(one))
  );
}

const borrowedWords: readonly (readonly [RegExp, string])[] = [
  [/டெல[ிீ]ட்|डिलीट|डिलिट/g, "delete"],
  [/க்ளியர்|கிளியர்|क्लियर/g, "clear"],
  [/க்ளீன்|கிளீன்|क्लीन/g, "clean"],
  [/ரிமூவ்|रिमूव/g, "remove"],
  [/ஆர்டர்ஸ்?|ऑर्डर्स?|आर्डर्स?/g, "orders"],
  [/டிஸ்க்|डिस्क/g, "disk"],
  [/ஃ?[ஃப]ுல்|फुल|फ़ुल/g, "full"],
  [/ட[ீி]பக்|डीबग|डिबग/g, "debug"],
  [/ர[ீி]ஸ்டார்ட்|रीस्टार्ट|रिस्टार्ट/g, "restart"],
  [/ரிலீஸ்|रिलीज़|रिलीज़|रिलीज/g, "release"],
];

const inEnglishLetters = (text: string): string =>
  borrowedWords.reduce((words, [borrowed, english]) => words.replace(borrowed, english), text);

type LineInput = Now & {
  readonly who?: Teammate;
  readonly line: SpokenLine;
  readonly told: Pick<Told, "ran"> & { readonly facts: readonly SpokenLine[]; readonly detail?: string };
  readonly heard: string;
};

type Claim = { readonly words: RegExp; readonly holds: (input: LineInput) => boolean };

const ranAny = (...names: readonly Told["ran"][number][]) => ({ told }: LineInput) => names.some((name) => told.ran.includes(name));

const lookedAt = ({ told }: LineInput): string => (told.ran.includes("look_up") ? (told.detail ?? "") : "");

const claims: readonly Claim[] = [
  { words: /[1-9]\d*\s*errors?\b/i, holds: (input) => /grep[^\n]*error/i.test(lookedAt(input)) },
  { words: /orders?\s*(are not|aren['’]t|not)\s*(coming|going|working)|orders? வரல|orders? नहीं/i, holds: ({ state }) => isFull(state) },
  {
    words:
      /\b(deleted|cleared|removed|wiped|erased|cleaned)\b|(delete|clear|clean|remove)\s*(பண்ணிட்ட|பண்ணியாச்சு|ஆயிடுச்சு|ஆச்சு)|அழிச்சிட்ட|அழிச்சாச்சு|(delete|clear|clean|remove|साफ़?|हटा|मिटा)\s*(कर\s*)?(दि|दी|चुक|हो ग)/i,
    holds: ranAny("delete_logs"),
  },
  {
    words: /orders?\b(?![^.?!।]*(n['’]t|\bnot\b|வரல|नहीं))[^.?!।]*(\b(coming|flowing|going through|back|working)\b|வருது|போகுது|வர ஆரம்பி|आ रहे|जा रहे|आने लग)/i,
    holds: ({ state }) => !isFull(state),
  },
  {
    words: /nobody can order|can['’]t order|orders?\s+(have\s+)?stopped|யாராலயும்|orders? நின்னு|कोई order नहीं|orders? रुक/i,
    holds: ({ state }) => isFull(state),
  },
  { words: /disk\s*(is|['’]s)?\s*full(?! of)|disk (மறுபடி )?full ஆயிடுச்சு|disk (फिर से )?full (है|हो गई)/i, holds: ({ state }) => isFull(state) },
  { words: /\bfixed\b|real fix|சரி ஆயிடுச்சு|சரி பண்ணிட்ட|ठीक हो ग|ठीक कर दि/i, holds: hasWon },
  {
    words: /debug[^.?!।]*(\b(off|disabled)\b|நிறுத்திட்ட|बंद)/i,
    holds: ({ state }) => !state.settings.debugLogging,
  },
  { words: /debug[^.?!।]*(\b(is|still) on\b|on-ல|on है)/i, holds: ({ state }) => state.settings.debugLogging },
  { words: /restarted|restart\s*(பண்ணிட்ட|ஆயிடுச்சு|कर दि|हो ग)/i, holds: ranAny("restart", "turn_off_debug", "undo_release") },
  {
    words: /\b(no|zero|0) errors?\b|errors? எதுவும் இல்ல|errors? (ஒண்ணும்|எதும்) இல்ல|कोई errors? नहीं/i,
    holds: ({ state, told }) => !isFull(state) && !/ERROR|^[1-9]\d*$/m.test(told.detail ?? ""),
  },
  { words: /\b(memory|cpu|ram|load)\b[^.?!।]*\b(full|high|heavy|maxed|running out|the problem|the issue|the cause)\b/i, holds: () => false },
  { words: /added[^.?!]*(disk|space|storage)|(rolled|reverted) back|\bupgraded\b/i, holds: ranAny("undo_release") },
];

const POINTS_AT_THE_SCREEN = /\bon (the|my|his|your) screen\b|screen-ல|screen (पर|में)/i;

const FINISHED = /[.?!।…]["'”’)]*\s*$/;
const mustBeMentioned = [/debug/i, /release|deploy|version/i, /\b(slow|slowly|slower)\b/i, /crash/i, /\b(memory|cpu|ram)\b/i, /network|internet/i, /database|\bdb\b/i, /traffic|hack|virus|attack/i];
const teamMustBeMentioned = [/\b(told|promised|called|emailed|refund\w*|discount\w*|lawyer|contract)\b/i, /\b(server|logs?)\b/i];

const lettersFromElsewhere = (language: Language) => new RegExp(`(?!${SCRIPT_OF[language].source}|\\p{Script=Latin})\\p{L}`, "u");
const FOREIGN = new Map(languageSchema.options.map((language) => [language, lettersFromElsewhere(language)]));

const isWrittenIn = (language: Language, text: string): boolean => (language === "english" || SCRIPT_OF[language].test(text)) && !FOREIGN.get(language)?.test(text);

export function lineIsTrue(input: LineInput): boolean {
  const { level, state, who = "selvam", line, told, heard } = input;
  const mentions = who === "selvam" ? mustBeMentioned : [...mustBeMentioned, ...teamMustBeMentioned];
  const screen = told.ran.includes("look_up") ? (told.detail ?? "").replace(/(\d)Gi?\b/g, "$1 GB") : "";
  const seen = screen === "" ? 0 : screen.trim().split("\n").length - 1;
  const facts = `${told.facts.map((fact) => `${fact.text} ${fact.subtitle}`).join(" ")} ${screen} ${seen} ${Math.max(0, seen - 1)}`;
  const said = inEnglishLetters(`${line.text}\n${line.subtitle}`);
  return (
    line.text.length <= MAX_LINE &&
    !(told.ran.includes("look_up") && POINTS_AT_THE_SCREEN.test(said)) &&
    FINISHED.test(line.text) &&
    FINISHED.test(line.subtitle) &&
    !new RegExp(`\\b${NAME_OF[who]}\\b`).test(line.subtitle) &&
    isWrittenIn(languageOf({ who, language: state.language }), line.text) &&
    isWrittenIn("english", line.subtitle) &&
    [line.text, line.subtitle].every((text) => numbersMatchState({ level, state, line: text, facts })) &&
    claims.every(({ words, holds }) => !words.test(said) || holds(input)) &&
    mentions.every((words) => !words.test(said) || words.test(facts) || words.test(inEnglishLetters(heard)))
  );
}
