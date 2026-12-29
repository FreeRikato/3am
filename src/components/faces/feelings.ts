import type { CallView } from "@/components/call/session";
import { namedIn } from "@/game/rules/names";
import type { Speaker, Teammate } from "@/game/shapes";
import { factsOf, type Facts } from "./facts";
import type { Mood } from "./moods";

export const TEAM = ["selvam", "karthik", "divya"] as const satisfies readonly Teammate[];
export type Moment = Pick<CallView, "status" | "state" | "screens" | "hands" | "problem"> & Partial<Pick<CallView, "heard">>;
type Moods = Readonly<Partial<Record<Teammate, Mood>>>;
export type Why =
  | "won" | "lost" | "wiped" | "orders_back" | "orders_stopped" | "asks_to_wipe" | "disk_full" | "said_no" | "cause_off" | "cause_found"
  | "clue" | "kept_logs" | "no_luck" | "problem" | "off_topic" | "rings_again" | "named" | "starts_talking" | "quiet";
export type Reaction = { readonly why: Why; readonly moods: Moods; readonly milliseconds: number };

const SMALL: ReadonlySet<Why> = new Set(["named", "starts_talking", "quiet"]);
const HIDES_THE_FACE: ReadonlySet<Mood> = new Set(["facepalm", "yawn", "phew"]);
const INSTEAD: Record<Mood, Mood> = {
  calm: "listen",
  listen: "calm",
  worried: "nervous",
  talk: "listen",
  think: "suspicious",
  type: "think",
  shock: "worried",
  panic: "nervous",
  confused: "suspicious",
  relief: "calm",
  cheer: "happy",
  happy: "relief",
  yawn: "calm",
  annoyed: "suspicious",
  phew: "relief",
  proud: "eager",
  facepalm: "annoyed",
  laugh: "happy",
  nervous: "worried",
  impressed: "eager",
  suspicious: "think",
  celebrate: "cheer",
  sad: "worried",
  eager: "listen",
};

const all = (mood: Mood): Moods => ({ selvam: mood, karthik: mood, divya: mood });
const showsFullDisk = ({ screens }: Moment) => screens.some(({ output, isRunning }) => !isRunning && /\b100%(?! →)/.test(output));
const waitsToDelete = ({ waitsFor }: Facts) => waitsFor === "delete_all" || waitsFor === "delete_some";

function changeIn(before: Facts, now: Facts): Reaction | null {
  const newlyDid = now.did.slice(before.did.length);
  const did = (action: string) => newlyDid.includes(action);
  const scored = (kind: string) => now.scored.slice(before.scored.length).includes(kind);
  const isDown = now.shop === "down";
  if (before.outcome !== "won" && now.outcome === "won") return { why: "won", moods: { selvam: "proud", karthik: "laugh", divya: "celebrate" }, milliseconds: 6000 };
  if (before.outcome !== "lost" && now.outcome === "lost") return { why: "lost", moods: { selvam: "sad", karthik: "facepalm", divya: "shock" }, milliseconds: 5000 };
  if (scored("evidence_lost") || (before.waitsFor === "delete_all" && did("delete_logs"))) return { why: "wiped", moods: { selvam: "facepalm", karthik: isDown ? "nervous" : "phew", divya: "sad" }, milliseconds: 3400 };
  if (before.shop !== "up" && now.shop === "up") return { why: "orders_back", moods: { selvam: "proud", karthik: "phew", divya: "cheer" }, milliseconds: 3400 };
  if (before.shop === "up" && isDown) return { why: "orders_stopped", moods: { selvam: "facepalm", karthik: "panic", divya: "shock" }, milliseconds: 2600 };
  if (before.waitsFor !== "delete_all" && now.waitsFor === "delete_all") return { why: "asks_to_wipe", moods: { selvam: "suspicious", karthik: "panic", divya: "shock" }, milliseconds: 2800 };
  if (waitsToDelete(before) && now.waitsFor === "nothing" && !did("delete_logs")) {
    const moods: Moods = before.waitsFor === "delete_all" ? { selvam: "proud", karthik: "nervous", divya: "phew" } : { selvam: "think", karthik: "nervous", divya: "confused" };
    return { why: "said_no", moods, milliseconds: 2600 };
  }
  if (!before.isCauseOff && now.isCauseOff) return { why: "cause_off", moods: { selvam: "proud", karthik: isDown ? "nervous" : "phew", divya: "impressed" }, milliseconds: 2800 };
  if (scored("cause_found")) return { why: "cause_found", moods: { selvam: "suspicious", karthik: "shock", divya: "impressed" }, milliseconds: 2800 };
  if (did("find_big") && !before.did.includes("find_big")) return { why: "clue", moods: { selvam: "impressed", karthik: "nervous", divya: "shock" }, milliseconds: 2400 };
  if (did("delete_logs")) return { why: "kept_logs", moods: { selvam: "proud", karthik: isDown ? "worried" : "phew", divya: "impressed" }, milliseconds: 2800 };
  if (did("restart") && isDown) return { why: "no_luck", moods: { selvam: "annoyed", karthik: "facepalm", divya: "sad" }, milliseconds: 2600 };
  if (did("off_topic")) return { why: "off_topic", moods: { selvam: "suspicious", karthik: "facepalm", divya: "laugh" }, milliseconds: 2400 };
  return null;
}

export function reactionTo(before: Moment, now: Moment): Reaction | null {
  const change = before.state && now.state && before.state !== now.state ? changeIn(factsOf(before.state), factsOf(now.state)) : null;
  if (change) return change;
  if (!showsFullDisk(before) && showsFullDisk(now)) return { why: "disk_full", moods: all("shock"), milliseconds: 1900 };
  if (!before.problem && now.problem) return { why: "problem", moods: { selvam: "suspicious", karthik: "nervous", divya: "confused" }, milliseconds: 2200 };
  if (before.status !== "listening" && now.status === "listening") return { why: "starts_talking", moods: { selvam: "listen", karthik: factsOf(now.state).shop === "down" ? "worried" : "listen", divya: "eager" }, milliseconds: 1500 };
  const named = now.heard && now.heard !== before.heard ? namedIn(now.heard) : null;
  return named ? { why: "named", moods: { [named]: "eager" }, milliseconds: 1600 } : null;
}

export function onPickingUp({ state }: Moment): Reaction | null {
  const { part, isRewound, outcome } = factsOf(state);
  const hasJustRung = outcome === "second_call" || (part === 2 && !isRewound && outcome === null);
  if (!hasJustRung) return null;
  return { why: "rings_again", moods: { selvam: "facepalm", karthik: "panic", divya: "sad" }, milliseconds: 3200 };
}

const IDLING: readonly [Moods, ...Moods[]] = [{ divya: "yawn" }, { karthik: "think" }, { selvam: "yawn" }, { divya: "think" }, { karthik: "yawn" }];
const WAITING_FOR_YES: readonly [Moods, ...Moods[]] = [{ karthik: "nervous" }, { selvam: "suspicious" }, { divya: "think" }];

export function whileQuiet(times: number, now: Moment): Reaction | null {
  if (now.status !== "yourTurn" || now.problem) return null;
  const { waitsFor, outcome } = factsOf(now.state);
  if (outcome !== null) return null;
  const from = waitsFor === "nothing" ? IDLING : WAITING_FOR_YES;
  return { why: "quiet", moods: from[times % from.length] ?? from[0], milliseconds: 3600 };
}

export type Feeling = { readonly shown: Reaction | null; readonly last: Reaction | null };
export const unmoved: Feeling = { shown: null, last: null };

export function feel({ shown, last }: Feeling, next: Reaction): Feeling {
  if (shown && !SMALL.has(shown.why) && SMALL.has(next.why)) return { shown, last };
  const moods: Partial<Record<Teammate, Mood>> = { ...next.moods };
  for (const who of TEAM) {
    const mood = moods[who];
    if (mood && last?.moods[who] === mood) moods[who] = INSTEAD[mood];
  }
  const fresh = { ...next, moods };
  return { shown: fresh, last: fresh };
}

export const settle = ({ last }: Feeling): Feeling => ({ shown: null, last });
export const wakeUp = (feeling: Feeling): Feeling => (feeling.shown?.why === "quiet" ? settle(feeling) : feeling);

export function moodOf(who: Teammate, now: Moment, speaker: Speaker | null): Mood {
  const { shop, part, isCauseOff, waitsFor } = factsOf(now.state);
  const isKarthik = who === "karthik";
  const isDown = shop === "down";
  const isComingBack = part === 2 && !isCauseOff;
  if (speaker === who) return "talk";
  if (speaker !== null || now.status === "listening") return isKarthik && isDown ? "worried" : "listen";
  if (who === "selvam" && (now.hands.typing || now.screens.some(({ isRunning }) => isRunning))) return "type";
  if (now.status === "thinking") return who === "selvam" ? "think" : "listen";
  if (waitsFor === "delete_all") return who === "selvam" ? "suspicious" : isKarthik ? "nervous" : "confused";
  if (waitsFor !== "nothing") return who === "selvam" ? "listen" : isKarthik ? "worried" : "confused";
  if (isDown || (shop === "up" && isComingBack)) return isKarthik ? "worried" : who === "selvam" ? "calm" : "listen";
  if (shop === "up") return who === "selvam" ? "calm" : "happy";
  return isKarthik && now.state === null ? "worried" : "calm";
}

type Shown = { readonly now: Moment; readonly speaker: Speaker | null; readonly reaction: Reaction | null };

export function shownMood(who: Teammate, { now, speaker, reaction }: Shown): Mood {
  const usual = moodOf(who, now, speaker);
  const mood = reaction?.moods[who];
  if (!mood) return usual;
  if (reaction.why === "quiet" && (speaker !== null || now.status !== "yourTurn")) return usual;
  return speaker === who && HIDES_THE_FACE.has(mood) ? "talk" : mood;
}
