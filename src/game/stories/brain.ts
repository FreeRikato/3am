import type { GameState } from "@/game/shapes";
import { genericChoices, type GenericChoice, type Story, type StoryStep } from "./form";

export type StoryChoice = { readonly kind: "generic"; readonly id: GenericChoice } | { readonly kind: "step"; readonly step: StoryStep };

export type StoryOrder = { readonly story: Story; readonly state: GameState; readonly heard: string; readonly signal?: AbortSignal };

export interface StoryBrain {
  choose(order: StoryOrder): Promise<readonly StoryChoice[]>;
}

const MOST_STEPS = 3;

const isGeneric = (id: string): id is GenericChoice => genericChoices.some((one) => one === id);

export function choiceOf(story: Story, id: string): StoryChoice {
  if (isGeneric(id)) return { kind: "generic", id };
  const step = story.steps.find((one) => one.id === id);
  return step ? { kind: "step", step } : { kind: "generic", id: "unclear" };
}

export const plainWords = (heard: string): string =>
  heard
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .replace(/\bdo not\b/g, "dont")
    .trim();

const LONGEST_ENDING = 3;
const says = (spoken: readonly string[], word: string): boolean => spoken.some((one) => one.startsWith(word) && one.length - word.length <= LONGEST_ENDING);

export const mentions = (heard: string, phrase: string): boolean => {
  const spoken = plainWords(heard).split(" ");
  return phrase.split(" ").every((word) => says(spoken, word));
};

export function stepIn(story: Story, heard: string): StoryStep | null {
  const words = plainWords(heard);
  const hint = story.hints.find(({ say }) => Object.values(say).some((one) => plainWords(one) === words));
  if (hint) return story.steps.find((step) => step.id === hint.step) ?? null;
  const scored = story.steps.map((step) => ({
    step,
    score: Math.max(0, ...step.heardAs.filter((phrase) => mentions(heard, phrase)).map((phrase) => phrase.split(" ").length)),
  }));
  const best = Math.max(...scored.map(({ score }) => score));
  return best === 0 ? null : (scored.find(({ score }) => score === best)?.step ?? null);
}

const BEFORE_STEPS: readonly (readonly [RegExp, GenericChoice])[] = [
  [/\btell (the )?client\b.*\b(not|isnt|yet|still|working|on it)\b/, "tell_working"],
  [/\btell (the )?client\b.*\b(fixed|solved|done)\b/, "tell_fixed"],
  [/\btell (the )?client\b/, "tell_working"],
  [/\bwhat (would|if|will happen|happens)\b/, "what_if"],
  [/\bhow long\b/, "how_long"],
];
const AFTER_STEPS: readonly (readonly [RegExp, GenericChoice])[] = [
  [/\bclient\b/, "client"],
  [/\b(customers?|complain\w*|people|users?|orders?)\b/, "customers"],
  [/\bwhat (should|do|can|now|next)\b/, "next_step"],
  [/\bwhat(s| is| are)? (wrong|the problem|happening|going on|broken)\b|\bwhat happened\b/, "problem"],
  [/^(delete|drop|clear|add|turn|stop|start|kill|change|block|call)\b/, "cant"],
];
const YES = /^(yes|yeah|yep|ok|okay|sure|go ahead|do it)\b/;
const NO = /^(no|nope|dont|do not|cancel|wait|never)\b|^stop$/;
const REFUSES = /\b(dont|do not|never)\b/;

function guess(story: Story, part: string): readonly StoryChoice[] {
  const heard = plainWords(part);
  const generic = (id: GenericChoice): StoryChoice => ({ kind: "generic", id });
  const matching = (table: typeof BEFORE_STEPS) => table.find(([words]) => words.test(heard))?.[1];
  const early = matching(BEFORE_STEPS);
  if (early) return [generic(early)];
  if (YES.test(heard)) return [generic("yes")];
  if (NO.test(heard)) {
    const rest = part.replace(/^[^,.!;]*[,.!;]?/, "");
    const step = stepThatStops(story, part) ?? (REFUSES.test(plainWords(rest)) ? null : stepIn(story, rest));
    return step ? [generic("no"), { kind: "step", step }] : [generic("no")];
  }
  const step = stepIn(story, part);
  return [step ? { kind: "step", step } : generic(matching(AFTER_STEPS) ?? "unclear")];
}

export const stepThatStops = (story: Story, heard: string): StoryStep | null =>
  story.steps.find((step) => step.heardAs.some((phrase) => REFUSES.test(phrase) && mentions(heard, phrase))) ?? null;

export const keywordStoryBrain: StoryBrain = {
  choose: async ({ story, heard }) => {
    const parts = heard.split(/,? (?:and )?then /i).filter((part) => part.trim() !== "");
    return (parts.length > 0 ? parts : [""]).flatMap((part) => guess(story, part)).slice(0, MOST_STEPS);
  },
};
