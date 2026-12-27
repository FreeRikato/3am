import type { Action } from "@/game/shapes";

const NOUNS = {
  database: /data ?base|\bdb\b|டேட்?டா ?பேஸ்|ड[ेा]टा ?बेस/i,
  cache: /\bcach(e|es|ed|ing)\b|கேச்|கேஷ்|कैश/i,
  retries: /\bretr(y|ies|ying)\b|ர[ிீ]ட்ரை|र[िी]ट्रा[ईइ]/i,
} as const;

const CHANGES = /drop|delet|clear|clean|remov|wipe|eras|kill|stop|restart|reboot|reset|roll|undo|scal|add|டெலிட்|அழி|हटा|मिटा|उड़ा|उड़ा|डिलीट|बंद|रोक/i;
const LOOKS = /\b(check|look|see|show|is|are|how|status)\b|பாரு|பாக்|காட்டு|देख|दिखा|चेक/i;

type OffLimits = keyof typeof NOUNS;

const NAMES = ["database", "cache", "retries"] as const satisfies readonly OffLimits[];
const ALSO_BEFORE = /\b(and|also|plus|then|aur)\b|அப்புறம்|और|फिर/i;
const ALSO_AFTER = /^\S*\s*(too|also|as well|bhi|भी)(?![\p{L}\p{M}])|^\S*[யவ]?ும்/iu;
const LOGS = /\blogs?\b|லாக்|लॉग/i;
const NEXT_ORDER = /[.,;!?।\n]|\b(?:and|then|also|plus|aur|phir|karke|pannitt?u)\b|அப்புறம்|(?<=ிட்டு)\s|और|फिर|करके/i;

const ORDER_WORDS: Partial<Record<Action["do"], RegExp>> = {
  delete_logs: /delete|clear|clean|remove|wipe|erase|space|டெலிட்|டிலீட்|அழி|க்ளியர்|கிளியர்|हटा|मिटा|उड़ा|उड़ा|साफ|डिलीट|क्लियर/i,
  undo_release: /release|undo|roll ?back|revert|version|deploy|ரிலீஸ்|பழைய|रिलीज|पुरान|वापस/i,
  turn_off_debug: /debug|logging|\boff\b|டீபக்|ஆஃப்|डीबग|बंद/i,
  restart: /restart|reboot|ரீஸ்டார்ட்|र[ीि]स्टार्ट/i,
};

const NAMED: Partial<Record<Action["do"], RegExp>> = {
  undo_release: /release|deploy|ரிலீஸ்|रिलीज/i,
  turn_off_debug: /debug|டீபக்|डीबग/i,
  restart: /\b(app|shop|server)\b/i,
};

const offLimitsIn = (words: string): OffLimits | null => NAMES.find((name) => NOUNS[name].test(words)) ?? null;

function aroundIt(words: string): { readonly before: string; readonly after: string } | null {
  const name = offLimitsIn(words);
  const found = name && NOUNS[name].exec(words);
  return found ? { before: words.slice(0, found.index), after: words.slice(found.index + found[0].length) } : null;
}

export function isAnotherThing(heard: string): boolean {
  const around = aroundIt(heard);
  return around !== null && !LOGS.test(heard) && !ALSO_BEFORE.test(around.before) && !ALSO_AFTER.test(around.after);
}

function wasOrdered(heard: string, step: Action): boolean {
  if (LOGS.test(heard) && step.do === "delete_logs") return true;
  if (step.do === "answer_question" && step.about === "deleting") return LOGS.test(heard);
  const words = ORDER_WORDS[step.do];
  if (!words) return true;
  return heard.split(NEXT_ORDER).some((part) => {
    const around = aroundIt(part);
    return around ? NAMED[step.do]?.test(around.before) : words.test(part);
  });
}

export function keepOffLimits(heard: string, steps: readonly Action[]): readonly Action[] {
  const about = offLimitsIn(heard);
  if (about === null) return steps;
  const isRefused = steps.some((step) => step.do === "wont_do");
  const onlyLooks = LOOKS.test(heard) && !CHANGES.test(heard);
  return steps.flatMap((step): readonly Action[] => {
    if (step.do === "wont_do" && step.about === "database" && onlyLooks) return [{ do: "look_up", command: "systemctl status postgresql" }];
    if (wasOrdered(heard, step)) return [step];
    return isRefused ? [] : [{ do: "wont_do", about }];
  });
}
