import { z } from "zod";
import { pageSchema } from "@/game/shapes/event";
import type { Words } from "@/levels/words";

const id = z.string().regex(/^[a-z][a-z_]*$/);
const text = z.string().min(1);
const spoken = z.string().min(1).max(150);

export const wordsSchema = z.strictObject({ tamil: spoken, hindi: spoken, english: spoken }) satisfies z.ZodType<Words>;
const divyaWordsSchema = z.strictObject({ hindi: spoken, english: spoken });

export const storyLineSchema = z.discriminatedUnion("who", [
  z.strictObject({ who: z.literal("selvam"), says: wordsSchema }),
  z.strictObject({ who: z.literal("divya"), says: divyaWordsSchema }),
  z.strictObject({ who: z.literal("karthik"), says: spoken }),
]);
export type StoryLine = z.infer<typeof storyLineSchema>;

const linesSchema = z
  .array(storyLineSchema)
  .min(1)
  .max(2)
  .refine((lines) => new Set(lines.map(({ who }) => who)).size === lines.length, "Each person speaks once");

const conditionSchema = z.union([
  z.strictObject({ fact: id, is: z.boolean() }),
  z.strictObject({ part: z.union([z.literal(1), z.literal(2)]) }),
]);
export type Condition = z.infer<typeof conditionSchema>;
const when = z.array(conditionSchema);

const [shopPage, , releasesPage, , , tablePage] = pageSchema.options;
const screenSchema = z.strictObject({
  command: text,
  output: z.string(),
  page: z.discriminatedUnion("page", [shopPage, releasesPage, tablePage, z.strictObject({ page: z.literal("chart"), address: text, title: text })]).nullable(),
});
export type StoryScreen = z.infer<typeof screenSchema>;

const resultSchema = z.strictObject({
  when,
  asks: z.strictObject({ says: wordsSchema, yes: text, no: text }).nullable().default(null),
  screen: screenSchema.nullable().default(null),
  says: linesSchema,
  starts: z.array(id).default([]),
  stops: z.array(id).default([]),
  meterTo: z.number().nonnegative().nullable().default(null),
  offers: id.nullable().default(null),
  showsCause: z.boolean().default(false),
  counts: z.boolean().default(true),
});
export type StoryResult = z.infer<typeof resultSchema>;

const stepSchema = z.strictObject({
  id,
  kind: z.enum(["look", "real_fix", "tempting_fix", "costly_fix"]),
  about: text,
  heardAs: z.array(z.string().regex(/^[a-z0-9 ]+$/)).min(1),
  results: z.array(resultSchema).min(1),
});
export type StoryStep = z.infer<typeof stepSchema>;

const hintSchema = z.strictObject({ step: id, why: z.string().min(1).max(60), say: wordsSchema, offer: wordsSchema });
export type StoryHint = z.infer<typeof hintSchema>;

const missed = z.strictObject({ text, nextTime: text });
const ending = z.strictObject({ title: text, next: text });

export const genericChoices = ["yes", "no", "problem", "customers", "client", "tell_fixed", "tell_working", "how_long", "next_step", "what_if", "cant", "off_topic", "unclear"] as const;
export type GenericChoice = (typeof genericChoices)[number];

const plainSchema = z.strictObject({
  version: z.literal(1),
  id: z.enum(["level-2", "level-3", "made"]),
  title: text,
  cause: text,
  startsAt: z.iso.time({ precision: -1 }),
  minutesPerTurn: z.number().positive(),
  brokenMinutesBefore: z.number().positive(),
  ordersPerMinute: z.number().positive(),
  scoredMinutes: z.number().positive(),
  facts: z.record(id, z.strictObject({ means: text, atStart: z.boolean(), breaksTheApp: z.boolean(), isTheCause: z.boolean() })),
  meter: z.strictObject({
    counts: text,
    history: z.array(z.number().nonnegative()).min(2),
    minutesBetween: z.number().positive(),
    atStart: z.number().nonnegative(),
    most: z.number().positive(),
    perMinute: z.number().positive(),
    growsWhile: id,
  }),
  opening: linesSchema,
  secondCall: z.strictObject({ afterMinutes: z.number().positive(), ringsEarlyAt: z.number().positive(), opening: linesSchema }),
  runsOut: z.strictObject({ starts: z.array(id).min(1), says: storyLineSchema }),
  answers: z.strictObject({ problem: storyLineSchema, customers: z.strictObject({ broken: storyLineSchema, working: storyLineSchema }) }),
  steps: z.array(stepSchema).min(5).max(9),
  hints: z.array(hintSchema).min(2),
  report: z.strictObject({
    didWell: z.strictObject({ found_first: text, first_call_fix: text, looked_first: text, back_again: text, picked_up: text }),
    missed: z.strictObject({ hung_up_while_broken: missed, costly: missed, fixed_blind: missed, left_it: missed, hung_up_early: missed, changed_first: missed, never_asked: missed, nothing: missed }),
  }),
  screen: z.strictObject({
    choice: z.string().min(1).max(24),
    calling: z.string().min(1).max(48),
    callingAgain: z.string().min(1).max(48),
    counter: z.array(z.strictObject({ when, small: z.string().min(1).max(24), big: z.string().min(1).max(20), isGood: z.boolean() })).min(1),
    endings: z.strictObject({ none: ending, one: ending, two: ending, three: ending }),
  }),
});

const BLANK = /\{([^}]*)\}/g;
const KNOWN_BLANK = /^(meter|left|minutes|now(-\d+)?)$/;

function textsIn(value: unknown): readonly string[] {
  if (typeof value === "string") return [value];
  return typeof value === "object" && value !== null ? Object.values(value).flatMap(textsIn) : [];
}

export const storySchema = plainSchema.superRefine((story, context) => {
  const say = (message: string) => context.addIssue({ code: "custom", message });
  const steps = new Set(story.steps.map((step) => step.id));
  const generic: ReadonlySet<string> = new Set(genericChoices);
  const needFact = (fact: string) => fact in story.facts || say(`No fact is called ${fact}`);
  const needStep = (step: string) => steps.has(step) || say(`No step is called ${step}`);
  const needConditions = (conditions: readonly Condition[]) => conditions.forEach((one) => "fact" in one && needFact(one.fact));

  if (steps.size !== story.steps.length) say("Two steps share a name");
  for (const step of story.steps) {
    if (generic.has(step.id)) say(`${step.id} is already an answer in every level`);
    if (step.results.at(-1)?.when.length !== 0) say(`The last result of ${step.id} must fit every time`);
    for (const result of step.results) {
      needConditions(result.when);
      [...result.starts, ...result.stops].forEach(needFact);
      if (result.offers) needStep(result.offers);
      if (step.kind === "look" && (result.starts.length > 0 || result.stops.length > 0 || result.meterTo !== null)) say(`${step.id} is a look, so it changes nothing`);
    }
  }
  for (const hint of story.hints) needStep(hint.step);
  for (const kind of ["look", "real_fix", "tempting_fix"] as const) if (!story.steps.some((step) => step.kind === kind)) say(`There is no ${kind}`);
  const facts = Object.values(story.facts);
  if (!facts.some((fact) => fact.atStart && fact.breaksTheApp)) say("The app is not broken at the start");
  if (!facts.some((fact) => fact.atStart && fact.isTheCause)) say("There is no cause at the start");
  needFact(story.meter.growsWhile);
  story.runsOut.starts.forEach(needFact);
  story.screen.counter.forEach((one) => needConditions(one.when));
  if (story.screen.counter.at(-1)?.when.length !== 0) say("The last counter must fit every time");
  const spokenOrShown = [story.opening, story.secondCall, story.answers, story.runsOut, story.steps.map(({ results }) => results), story.screen.counter];
  for (const words of textsIn(spokenOrShown)) {
    for (const [, blank = ""] of words.matchAll(BLANK)) if (!KNOWN_BLANK.test(blank)) say(`Nothing fills {${blank}}`);
  }
});
export type Story = z.infer<typeof storySchema>;
export type StoryInput = z.input<typeof storySchema>;

export const fillBlanks = (words: string, fill: (blank: string) => string): string => words.replace(BLANK, (_, blank: string) => fill(blank));
