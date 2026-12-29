import type { GameEvent, Page } from "@/game/shapes";
import { PACE, pick, type Job } from "./pace";
import type { Random } from "./random";

export type ScreenEvent = Extract<GameEvent, { type: "screen" }>;
export type Screen = { readonly command: string; readonly output: string; readonly isRunning?: true };
export type App = "terminal" | "browser" | "chat";
export type Spot = "rest" | "dock" | "address" | App;
export type Seen = { readonly screens: readonly Screen[]; readonly page: Page | null; readonly front: "desktop" | App };

export type Hands = {
  readonly pointer: { readonly spot: Spot; readonly drift: readonly [number, number]; readonly travelMs: number };
  readonly typing: { readonly into: App; readonly text: string } | null;
};
export const restingHands: Hands = { pointer: { spot: "rest", drift: [0, 0], travelMs: 0 }, typing: null };

export type Move =
  | { readonly do: "point"; readonly spot: Spot; readonly travelMs: number }
  | { readonly do: "click"; readonly spot: Spot }
  | { readonly do: "type"; readonly job: number; readonly into: App; readonly text: string }
  | { readonly do: "enter"; readonly job: number }
  | { readonly do: "disk"; readonly job: number; readonly shown: number }
  | { readonly do: "result"; readonly job: number };
export type Beat = { readonly at: number; readonly move: Move };
export type Plan = { readonly beats: readonly Beat[]; readonly doneAt: number };

type Step = { readonly after: number; readonly move: Move };
type Key = { readonly after: number; readonly text: string };

export const ADDRESSES = { shop: "kadai.example/pay", graphs: "status.kadai.example/disk", releases: "releases.kadai.example" } as const;
export const addressOf = (page: Exclude<Page, { page: "chat" }>): string => ("address" in page ? page.address : ADDRESSES[page.page]);
const LETTERS = "qwertyuiopasdfghjklzxcvbnm";
const PATH_PART = /^[\w.-]{3,}\/?/;
const RESTARTS = /systemctl restart|shop-release/;
const MOST_UP_ARROWS = 3;
const MOST_CHAT_KEYS = 30;

export const appOf = ({ page }: ScreenEvent): App => (page === null ? "terminal" : page.page === "chat" ? "chat" : "browser");
export const isRestart = ({ command }: ScreenEvent): boolean => /systemctl restart/.test(command);

export function jobOf({ command, page, disk }: ScreenEvent): Job {
  if (disk) return "delete";
  return page === null && RESTARTS.test(command) ? "restart" : "look";
}

function pasteLength(command: string): number {
  if (command.length <= PACE.longestTypedCommand) return 0;
  const endings = [...command.matchAll(/ (?=\S)/g)].map(({ index }) => index + 1);
  return endings.find((start) => command.length - start <= PACE.longestTypedEnding) ?? command.length;
}

function neighbourOf(letter: string): string | undefined {
  const at = LETTERS.indexOf(letter);
  return at < 0 ? undefined : (LETTERS[at + 1] ?? LETTERS[at - 1]);
}

function typeByHand(text: string, from: number, random: Random): Key[] {
  const keys: Key[] = [];
  const slipAt = random() < PACE.typoChance ? from + 1 + Math.floor(random() * Math.max(1, text.length - from - 1)) : -1;
  let at = from;
  let hasSlipped = false;
  while (at < text.length) {
    const before = text[at - 1];
    const part = before === "/" ? PATH_PART.exec(text.slice(at))?.[0] : undefined;
    const wrong = !hasSlipped && slipAt >= 0 && at >= slipAt ? neighbourOf(text[at] ?? "") : undefined;
    const rhythm = pick(random, PACE.key) + (before === " " || before === "/" ? pick(random, PACE.afterSpaceOrSlash) : 0);
    if (wrong) {
      hasSlipped = true;
      keys.push({ after: rhythm, text: text.slice(0, at) + wrong }, { after: pick(random, PACE.noticesTypo), text: text.slice(0, at) });
    }
    keys.push({ after: rhythm, text: text.slice(0, at + 1) });
    at += 1;
    if (!part) continue;
    at += part.length - 1;
    keys.push({ after: pick(random, PACE.tabFillsIn), text: text.slice(0, at) });
  }
  return keys;
}

function commandKeys(command: string, history: readonly string[], random: Random): Key[] {
  const ago = history.toReversed().indexOf(command);
  if (ago >= 0) {
    const flipped = history.slice(-Math.min(ago, MOST_UP_ARROWS - 1)).toReversed();
    return [...(ago > 0 ? flipped : []), command].map((text) => ({ after: pick(random, PACE.upArrow), text }));
  }
  const pasted = pasteLength(command);
  const start = pasted > 0 ? [{ after: pick(random, PACE.findsPaste), text: command.slice(0, pasted) }] : [];
  return [...start, ...typeByHand(command, pasted, random)];
}

function addressKeys(address: string, random: Random): Key[] {
  const letters = [1, 2, 3].map((length) => ({ after: pick(random, PACE.key), text: address.slice(0, length) }));
  return [...letters, { after: pick(random, PACE.finishesAddress), text: address }];
}

function chatKeys(text: string, random: Random): Key[] {
  const size = Math.ceil(text.length / MOST_CHAT_KEYS);
  return Array.from({ length: Math.ceil(text.length / size) }, (_, index) => ({ after: pick(random, PACE.key), text: text.slice(0, (index + 1) * size) }));
}

const isSamePage = (one: Page | null, other: Page): boolean => one !== null && one.page !== "chat" && other.page !== "chat" && addressOf(one) === addressOf(other);

function isAgain(event: ScreenEvent, { screens, page }: Seen): boolean {
  return event.page ? isSamePage(page, event.page) : screens.some(({ command }) => command === event.command);
}

type Planned = { readonly event: ScreenEvent; readonly job: number; readonly seen: Seen; readonly random: Random };

function stepsFor({ event, job, seen, random }: Planned): Step[] {
  const { command, page, disk = [] } = event;
  const into = appOf(event);
  const steps: Step[] = [];
  const goTo = (spot: Spot, after: number) => {
    const travelMs = pick(random, PACE.pointerTravel);
    steps.push({ after, move: { do: "point", spot, travelMs } }, { after: travelMs + pick(random, PACE.beforeClick), move: { do: "click", spot } });
  };
  if (seen.front !== into) goTo(into, 0);
  else if (into === "browser") goTo("address", 0);

  const again = isAgain(event, seen);
  const keys = (() => {
    if (page === null) return commandKeys(command, seen.screens.map((one) => one.command), random);
    if (page.page === "chat") return chatKeys(page.text, random);
    return again ? [{ after: 0, text: addressOf(page) }] : addressKeys(addressOf(page), random);
  })();
  const settles = steps.length > 0 ? pick(random, PACE.windowOpens) : 0;
  for (const [index, { after, text }] of keys.entries()) steps.push({ after: index === 0 ? after + settles : after, move: { do: "type", job, into, text } });

  const checks = command.length > PACE.longestTypedCommand && page === null && !again ? pick(random, PACE.checksLongCommand) : 0;
  steps.push({ after: pick(random, PACE.beforeEnter) + checks, move: { do: "enter", job } });
  const runs = again && !disk.length ? PACE.commandRuns.again : PACE.commandRuns[jobOf(event)];
  for (const index of disk.keys()) steps.push({ after: pick(random, index === 0 ? runs : PACE.eachDiskDrop), move: { do: "disk", job, shown: index + 1 } });
  steps.push({ after: pick(random, runs), move: { do: "result", job } });
  return steps;
}

function withoutMotion(steps: readonly Step[]): Step[] {
  const kept: Step[] = [];
  let waited = 0;
  for (const [index, { after, move }] of steps.entries()) {
    waited += after;
    const next = steps[index + 1]?.move;
    if (move.do === "point" || (move.do === "type" && next?.do === "type")) continue;
    kept.push({ after: move.do === "type" ? Math.min(waited, PACE.longestStillPause) : waited, move });
    waited = 0;
  }
  return kept;
}

type Turn = { readonly screens: readonly ScreenEvent[]; readonly seen: Seen; readonly knownAt: number; readonly isStill: boolean; readonly random: Random };

export function planHands({ screens, seen, knownAt, isStill, random }: Turn): Plan {
  const steps: Step[] = [];
  const targets: number[] = [];
  let now = seen;
  for (const [job, event] of screens.entries()) {
    const quicker = PACE.extraStepsAreQuickerBy ** job;
    const own = stepsFor({ event, job, seen: now, random });
    const paced = (isStill ? withoutMotion(own) : own).map(({ after, move }) => ({ after: after * quicker, move }));
    const reading = pick(random, PACE.reads) * quicker;
    steps.push(...paced);
    if (job < screens.length - 1) steps.push({ after: reading, move: { do: "point", spot: "rest", travelMs: pick(random, PACE.pointerTravel) } });
    targets.push(pick(random, isAgain(event, now) && jobOf(event) === "look" ? PACE.realAnswerAt.again : PACE.realAnswerAt[jobOf(event)]));
    now = {
      front: appOf(event),
      page: event.page && event.page.page !== "chat" ? event.page : now.page,
      screens: event.page ? now.screens : [...now.screens, { command: event.command, output: event.output }],
    };
  }
  const reads = pick(random, PACE.reads);
  const starts = Math.max(knownAt, pick(random, PACE.handsStart));
  const natural = steps.reduce((sum, { after }) => sum + after, reads);
  const target = Math.min(PACE.longestTurn, Math.max(...targets) + (screens.length - 1) * PACE.eachExtraStep);
  const mostStretch = isStill ? 1 : PACE.mostLinger;
  const stretch = Math.min(mostStretch, Math.max(PACE.mostHurry, (target - starts) / natural));
  let at = starts;
  const beats = steps.map(({ after, move }) => {
    at += after * stretch;
    return { at, move: move.do === "point" ? { ...move, travelMs: move.travelMs * stretch } : move };
  });
  return { beats: isStill ? beats.filter(({ move }) => move.do !== "point") : beats, doneAt: at + reads * stretch };
}
