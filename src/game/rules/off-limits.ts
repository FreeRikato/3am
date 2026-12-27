const NOUNS = {
  database: /data ?base|\bdb\b|டேட்?டா ?பேஸ்|ड[ेा]टा ?बेस/i,
  cache: /\bcach(e|es|ed|ing)\b|கேச்|கேஷ்|कैश/i,
  retries: /\bretr(y|ies|ying)\b|ர[ிீ]ட்ரை|र[िी]ट्रा[ईइ]/i,
} as const;

export type OffLimits = keyof typeof NOUNS;

const NAMES = ["database", "cache", "retries"] as const satisfies readonly OffLimits[];
const ALSO_BEFORE = /\b(and|also|plus|then|aur)\b|அப்புறம்|और|फिर/i;
const ALSO_AFTER = /^\S*\s*(too|also|as well|bhi|भी)(?![\p{L}\p{M}])|^\S*[யவ]?ும்/iu;
const LOGS = /\blogs?\b|லாக்|लॉग/i;

export const offLimitsIn = (words: string): OffLimits | null => NAMES.find((name) => NOUNS[name].test(words)) ?? null;

export function isAnotherThing(heard: string): boolean {
  const name = offLimitsIn(heard);
  const found = name && NOUNS[name].exec(heard);
  if (!found || LOGS.test(heard)) return false;
  return !ALSO_BEFORE.test(heard.slice(0, found.index)) && !ALSO_AFTER.test(heard.slice(found.index + found[0].length));
}
