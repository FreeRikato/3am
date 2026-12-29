import type { GameState, Page, StoryState } from "@/game/shapes";
import { languageOf } from "@/game/shapes";
import type { Said } from "@/game/rules/types";
import { inLanguage } from "@/levels/words";
import { fillBlanks, type Condition, type Story, type StoryHint, type StoryLine, type StoryResult, type StoryScreen, type StoryStep } from "./form";

export type StoryNow = { readonly story: Story; readonly state: GameState };

export class NotAStoryError extends Error {
  override readonly name = "NotAStoryError";
}

export function storyOf({ story, callId }: Pick<GameState, "story" | "callId">): StoryState {
  if (!story) throw new NotAStoryError(`Call ${callId} is not on a story level`);
  return story;
}

const anyTrue = ({ story, state }: StoryNow, which: "breaksTheApp" | "isTheCause"): boolean => storyOf(state).facts.some((fact) => story.facts[fact]?.[which]);

export const isBroken = (now: StoryNow): boolean => anyTrue(now, "breaksTheApp");
export const hasCause = (now: StoryNow): boolean => anyTrue(now, "isTheCause");

export const fits = ({ state }: { readonly state: GameState }, conditions: readonly Condition[]): boolean =>
  conditions.every((one) => ("fact" in one ? storyOf(state).facts.includes(one.fact) === one.is : one.part === state.part));

export const stepNamed = (story: Story, id: string): StoryStep | undefined => story.steps.find((step) => step.id === id);
export const resultNow = (state: GameState, step: StoryStep): StoryResult | undefined => step.results.find(({ when }) => fits({ state }, when));

export function nextHint({ story, state }: StoryNow): StoryHint | null {
  const { done } = storyOf(state);
  const last = story.hints.findLastIndex(({ step }) => done.some((one) => one.step === step));
  return story.hints[last + 1] ?? story.hints.at(-1) ?? null;
}

const DISK = { sizeGb: 100, otherGb: 50 } as const;
const LOGS_GB = { broken: 50, working: 0 } as const;

export function withStory({ story, state }: StoryNow, change: Partial<StoryState>): GameState {
  const next: GameState = { ...state, story: { ...storyOf(state), ...change } };
  const now = { story, state: next };
  return {
    ...next,
    disk: { ...DISK, logsGb: isBroken(now) ? LOGS_GB.broken : LOGS_GB.working },
    settings: { debugLogging: hasCause(now), releaseUndone: false },
  };
}

const DAY_MINUTES = 24 * 60;

export function clockAt({ story, state }: StoryNow, elapsedSeconds = state.clock.elapsedSeconds): string {
  const [hours = 0, minutes = 0] = story.startsAt.split(":").map(Number);
  const total = hours * 60 + minutes + Math.floor(elapsedSeconds / 60);
  const day = ((total % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return `${String(Math.floor(day / 60)).padStart(2, "0")}:${String(day % 60).padStart(2, "0")}`;
}

export function fill(now: StoryNow, words: string): string {
  const { story, state } = now;
  const { elapsedSeconds } = state.clock;
  const meter = Math.round(storyOf(state).meter);
  return fillBlanks(words, (blank) => {
    if (blank === "meter") return String(meter);
    if (blank === "left") return String(Math.max(0, story.meter.most - meter));
    if (blank === "minutes") return String(story.brokenMinutesBefore + Math.floor(elapsedSeconds / 60));
    return clockAt(now, elapsedSeconds - Number(blank.split("-")[1] ?? 0) * 60);
  });
}

export function sayStory(now: StoryNow, line: StoryLine): Said {
  const { language } = now.state;
  if (line.who === "karthik") {
    const text = fill(now, line.says);
    return { who: line.who, spokenIn: "english", text, subtitle: text };
  }
  if (line.who === "divya") return { who: line.who, spokenIn: "hindi", text: fill(now, line.says.hindi), subtitle: fill(now, line.says.english) };
  return { who: line.who, spokenIn: languageOf({ who: line.who, language }), text: fill(now, inLanguage(line.says, language)), subtitle: fill(now, line.says.english) };
}

const MOST_POINTS = 24;

export function pageFor(now: StoryNow, page: StoryScreen["page"]): Page | null {
  if (page?.page === "table") {
    return { ...page, rows: page.rows.map((row) => ({ ...row, cells: row.cells.map((cell) => fill(now, cell)) })) };
  }
  if (page?.page !== "chart") return page;
  const { story, state } = now;
  const { history, minutesBetween, most } = story.meter;
  const { meter, readings } = storyOf(state);
  const past = history.map((value, index) => ({ time: clockAt(now, (index - history.length) * minutesBetween * 60), value }));
  const since = readings.map(({ elapsedSeconds, value }) => ({ time: clockAt(now, elapsedSeconds), value: Math.round(value) }));
  return { ...page, most, points: [...past, ...since, { time: clockAt(now), value: Math.round(meter) }].slice(-MOST_POINTS) };
}

const ordersBy = (story: Story, minute: number): number => Math.round(Math.min(minute, story.scoredMinutes) * story.ordersPerMinute);

export function ordersIn(now: StoryNow, minutes: number): number {
  if (isBroken(now)) return 0;
  const from = now.state.clock.elapsedSeconds / 60;
  return ordersBy(now.story, from + minutes) - ordersBy(now.story, from);
}

const isGrowing = ({ story, state }: StoryNow): boolean => storyOf(state).facts.includes(story.meter.growsWhile);

export function passMinutes(now: StoryNow, minutes: number): GameState {
  const { story, state } = now;
  const { meter, readings } = storyOf(state);
  const { most, perMinute } = story.meter;
  const limit = state.part === 1 ? Math.max(meter, story.secondCall.ringsEarlyAt) : most;
  const { elapsedSeconds } = state.clock;
  const count = ordersIn(now, minutes);
  const later: GameState = {
    ...state,
    clock: { elapsedSeconds: elapsedSeconds + Math.round(minutes * 60) },
    scoreEvents: count > 0 ? [...state.scoreEvents, { kind: "orders_saved", turn: state.turn, count }] : state.scoreEvents,
  };
  return withStory({ story, state: later }, {
    meter: isGrowing(now) ? Math.min(limit, meter + perMinute * minutes) : meter,
    readings: [...readings, { elapsedSeconds, value: meter }],
  });
}

const SOONEST_RING_MINUTES = 5;

export function minutesUntilSecondCall(now: StoryNow): number {
  const { afterMinutes, ringsEarlyAt } = now.story.secondCall;
  if (!isGrowing(now)) return afterMinutes;
  const room = (ringsEarlyAt - storyOf(now.state).meter) / now.story.meter.perMinute;
  return Math.min(afterMinutes, Math.max(SOONEST_RING_MINUTES, Math.round(room)));
}

export const hasRunOut = ({ story, state }: StoryNow): boolean => state.part === 2 && storyOf(state).meter >= story.meter.most;
