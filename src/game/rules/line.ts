import type { Language, SpokenLine } from "@/game/shapes";
import { diskPercent, isFull, wholeGb } from "./disk";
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
  readonly line: SpokenLine;
  readonly told: Pick<Told, "facts" | "ran">;
  readonly heard: string;
};

type Claim = { readonly words: RegExp; readonly holds: (input: LineInput) => boolean };

const ranAny = (...names: readonly Told["ran"][number][]) => ({ told }: LineInput) => names.some((name) => told.ran.includes(name));

const claims: readonly Claim[] = [
  {
    words:
      /\b(deleted|cleared|removed|wiped|erased|cleaned)\b|(delete|clear|clean|remove)\s*(பண்ணிட்ட|பண்ணியாச்சு|ஆயிடுச்சு|ஆச்சு)|அழிச்சிட்ட|அழிச்சாச்சு|(delete|clear|clean|remove|साफ़?|हटा|मिटा)\s*(कर\s*)?(दि|दी|चुक|हो ग)/i,
    holds: ranAny("delete_logs"),
  },
  {
    words: /orders?\b[^.?!।]*(\b(coming|flowing|going through|back|working)\b|வருது|போகுது|வர ஆரம்பி|आ रहे|जा रहे|आने लग)/i,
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
  { words: /added[^.?!]*(disk|space|storage)|(rolled|reverted) back|\bupgraded\b/i, holds: ranAny("undo_release") },
];

const secrets = [/debug/i, /release|deploy|version/i];

const scripts: Record<Language, (text: string) => boolean> = {
  tamil: (text) => /\p{Script=Tamil}/u.test(text) && !/\p{Script=Devanagari}/u.test(text),
  hindi: (text) => /\p{Script=Devanagari}/u.test(text) && !/\p{Script=Tamil}/u.test(text),
  english: (text) => !/\p{Script=Tamil}|\p{Script=Devanagari}/u.test(text),
};

export function lineIsTrue(input: LineInput): boolean {
  const { level, state, line, told, heard } = input;
  const facts = told.facts.map((fact) => `${fact.text} ${fact.subtitle}`).join(" ");
  const said = inEnglishLetters(`${line.text}\n${line.subtitle}`);
  return (
    line.text.length <= MAX_LINE &&
    scripts[state.language](line.text) &&
    scripts.english(line.subtitle) &&
    [line.text, line.subtitle].every((text) => numbersMatchState({ level, state, line: text, facts })) &&
    claims.every(({ words, holds }) => !words.test(said) || holds(input)) &&
    secrets.every((words) => !words.test(said) || words.test(facts) || words.test(inEnglishLetters(heard)))
  );
}
