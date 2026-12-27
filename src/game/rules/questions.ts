import type { Action, Teammate } from "@/game/shapes";

type Topic = Extract<Action, { do: "explain" }>["topic"];

const TOPICS: readonly (readonly [Topic, RegExp])[] = [
  ["df", /\bdf\b/i],
  ["debug_logging", /\bdebug|டீபக்|डीबग/i],
  ["release", /\breleases?\b|ரிலீஸ்|रिलीज/i],
  ["restart", /\brestart/i],
  ["retry", /\bretr(y|ies)\b/i],
  ["error", /\berrors?\b/i],
  ["disk", /\bdisk\b|டிஸ்க்|डिस्क/i],
  ["logs", /\blogs?\b/i],
  ["server", /\bserver\b|சர்வர்|सर्वर/i],
];
const WHAT_NOW = /\bwhat (should|do|can) (we|i|you) do\b|\bwhat (now|next)\b|(अब|आगे) क्या कर|என்ன பண்ண(லாம்|ணும்|றது)/i;
const ORDERS = /\borders?\b|ஆர்டர்|[ऑआ]र्डर/i;

export function settleQuestion(heard: string, step: Action, named: Teammate | null): Action {
  if (step.do === "explain" && step.topic === "other") return { ...step, topic: TOPICS.find(([, words]) => words.test(heard))?.[0] ?? "other" };
  if (step.do === "answer_question" && step.about === "problem" && WHAT_NOW.test(heard)) return { ...step, about: "next_step" };
  const isVague = step.do === "ask_team" && step.about === "orders" && named !== "divya" && !ORDERS.test(heard);
  return isVague ? { do: "answer_question", about: "problem" } : step;
}
