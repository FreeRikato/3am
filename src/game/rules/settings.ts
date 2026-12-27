import type { Action } from "@/game/shapes";

const LEVEL = /log[ _-]?level|\bdebug\b|லாக் ?லெவல்|டீபக்|लॉग ?लेवल|डीबग/i;
const CONFIG_FILE = /shop\.conf/i;
const EDIT = /\b(set|turn|change|switch|make|put|edit|update|modify|fix|flip|lower|revert)\b|மாத்து|மாற்று|மாத்தி|மாற்றி|बदल|सेट|एडिट/i;
const DO = /=|பண்ணு|பண்ணி|कर दो|करो|कर दे|करके/i;
const LOOKS = /\b(check|look|see|show|open|read|find)\b|பாரு|பாக்|காட்டு|செக்|देख|दिखा|चेक/i;
const QUIETER = /\b(info|warn(ing)?|back|off|normal)\b|இன்ஃபோ|பழைய (மாதிரி|படி)|பழையபடி|ஆஃப்|इन्फो|इंफो|वापस|पहले जैसा|बंद/i;
const ANOTHER_SETTING = /\bport\b|\d/i;
const LOUDER = /(\bto|=)\s*debug\b/i;
const REFUSES = /\b(don['’]?t|do not|not|never|stop)\b|வேண்டாம்|வேணாம்|மாத்தாத|பண்ணாத|(^|\s)मत(\s|$)|नहीं/i;
const ASKS = /^(what|why|how|when|who|is|are|was|did|does|do|should|which|where|if)\b|\bwhat if\b|\bwhy\b|\bwho\b|என்ன|ஏன்|யாரு|क्या|क्यों|किसने/i;
const POLITE = /^(can|could|will|would) you\b/i;

function ordersDebugOff(heard: string): boolean {
  const said = heard.trim();
  if (REFUSES.test(said) || ASKS.test(said) || LOUDER.test(said) || (said.includes("?") && !POLITE.test(said))) return false;
  const isEdit = EDIT.test(said);
  if (LEVEL.test(said)) return QUIETER.test(said) && (isEdit || (DO.test(said) && !LOOKS.test(said)));
  return CONFIG_FILE.test(said) && isEdit && !ANOTHER_SETTING.test(said);
}

const ROTATION = /rotat|रोटेट|ரொட்டேட்/i;
const STOPS_WRITING = /debug|log[ _-]?level|shop\.conf|writ|append|\b(stop|off)\b|release|டீபக்|ஆஃப்|நிறுத்|எழுத|डीबग|बंद|लिख|रोक/i;

const aboutTheSetting = (step: Action): boolean => step.do === "look_up" && /LOG_LEVEL|shop\.conf/.test(step.command);
const isMisread = (step: Action): boolean => aboutTheSetting(step) || step.do === "unclear" || (step.do === "wont_do" && step.about === "other");

export function settleDebug(heard: string, steps: readonly Action[]): readonly Action[] {
  if (ROTATION.test(heard) && !STOPS_WRITING.test(heard)) return steps.map((step) => (step.do === "turn_off_debug" ? { do: "wont_do", about: "other" } : step));
  if (!ordersDebugOff(heard)) return steps;
  if (steps.some((step) => step.do === "turn_off_debug" || step.do === "undo_release")) return steps.filter((step) => !aboutTheSetting(step));
  const misread = steps.findIndex(isMisread);
  if (misread !== -1) return steps.with(misread, { do: "turn_off_debug" });
  return steps.flatMap((step): readonly Action[] => (step.do === "restart" ? [{ do: "turn_off_debug" }, step] : [step]));
}
