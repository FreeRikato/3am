import type { Teammate } from "@/game/shapes";
import type { Pose, Raised } from "./draw";
import { lookOf, type Mood, type Mouth, type Turn } from "./moods";

export type Cue = { readonly mood: Mood; readonly isSpeaking: boolean; readonly loudness: number };

const EASE_MS = 75;
const TURN_MS: Partial<Record<Mood, number>> = { talk: 620, panic: 230, shock: 170, cheer: 260, happy: 1700, calm: 2600, listen: 2900, worried: 2400, type: 4000, phew: 900, laugh: 240, celebrate: 320, nervous: 1100, suspicious: 1500, eager: 1900 };
const JOLTS: ReadonlySet<Mood> = new Set(["shock", "panic", "cheer", "celebrate", "impressed"]);
const LOOPS: ReadonlySet<Mood> = new Set(["panic", "celebrate"]);
const HANDS: Partial<Record<Mood, Pick<Raised, "part" | "to">>> = {
  panic: { part: "palm", to: "sides" },
  cheer: { part: "fist", to: "sides" },
  celebrate: { part: "fist", to: "sides" },
  facepalm: { part: "palm", to: "eyes" },
  phew: { part: "fist", to: "brow" },
  yawn: { part: "fist", to: "chin" },
};
const PLAIN: ReadonlySet<Mood> = new Set(["calm", "listen", "worried", "talk", "think", "type", "confused", "relief", "happy", "eager"]);
const SHOCK_MS = 900;
const HANDS_AFTER_MS = 90;
const STILL_BEAT = 7;
const JOLT: readonly (readonly [number, number])[] = [[0, 1], [70, 0.885], [165, 1.11], [300, 0.965], [430, 1.015], [620, 1]];
const POP: readonly (readonly [number, number])[] = [[0, 1], [60, 0.965], [150, 1.025], [280, 1]];
const MOUTH_MS = 82;
const BLINK_MS = 150;

function along(keys: readonly (readonly [number, number])[], at: number): number {
  for (const [index, [end, value]] of keys.entries()) {
    const [start, before] = keys[index - 1] ?? [0, value];
    if (at > end) continue;
    const part = end === start ? 1 : (at - start) / (end - start);
    return before + (value - before) * part * part * (3 - 2 * part);
  }
  return keys.at(-1)?.[1] ?? 1;
}

const QUIET: readonly Mouth[] = ["rest", "hmm"];
const SOFT: readonly Mouth[] = ["ee", "oo", "ee"];
const FULL: readonly Mouth[] = ["ah", "oh", "ee", "ah"];
const oneOf = <T>(from: readonly T[], random: () => number): T | undefined => from[Math.floor(random() * from.length)];

function spoken(loudness: number, random: () => number): Mouth {
  const shapes = loudness < 0.05 ? QUIET : loudness < 0.2 ? SOFT : FULL;
  return oneOf(shapes, random) ?? "ah";
}

export function createActor(who: Teammate, random: () => number = Math.random) {
  const seat = who === "selvam" ? 0 : who === "karthik" ? 1 : 2;
  const now = { eye: 0.86, gazeX: 0, gazeY: 0, browL: 0, browR: 0, slopeL: 0, slopeR: 0, roll: 0, lift: 0, sparks: 0 };
  let mood: Mood = "calm";
  let raised: Pick<Raised, "part" | "to"> = { part: "palm", to: "sides" };
  let since = -10_000;
  let last = 0;
  let blinkAt = 1200 + random() * 2500;
  let mouth: Mouth = "rest";
  let mouthAt = -MOUTH_MS;
  let glance = 0;
  let glanceAt = 0;

  return function act(at: number, cue: Cue, isStill = false): Pose {
    if (cue.mood !== mood) {
      mood = cue.mood;
      since = at;
      raised = HANDS[mood] ?? raised;
    }
    const age = at - since;
    const look = lookOf(who, mood);
    const step = 1 - Math.exp(-Math.min(100, at - last) / EASE_MS);
    last = at;
    const turnMs = TURN_MS[mood] ?? 1500;
    const turn: Turn = look.turns[isStill ? 0 : JOLTS.has(mood) && !LOOPS.has(mood) ? Math.min(look.turns.length - 1, Math.floor(age / turnMs)) : Math.floor(age / turnMs) % look.turns.length] ?? "f";
    if (at > glanceAt && !isStill) {
      glance = random() < 0.35 ? (random() - 0.5) * 13 : 0;
      glanceAt = at + 700 + random() * 1700;
    }
    const sway = isStill ? 0 : Math.sin(at / 760 + seat * 2);
    const shake = mood === "panic" && !isStill ? Math.sin(age / 46 + seat * 2) : 0;
    const giggle = mood === "laugh" && !isStill ? Math.abs(Math.sin(age / 95)) : 0;
    const beat = cue.isSpeaking ? Math.min(1, cue.loudness * 1.6) : 0;
    const aims = {
      eye: look.eye,
      gazeX: isStill ? look.gaze[0] : mood === "panic" ? (Math.floor(age / 170) % 2 ? 6 : -6) : mood === "type" ? Math.sin(at / 260) * 6 : mood === "suspicious" ? Math.sin(age / 420) * 11 : mood === "nervous" ? Math.sin(age / 210) * 9 : look.gaze[0] + glance,
      gazeY: look.gaze[1],
      browL: look.brow[0] - beat * 5,
      browR: look.brow[1] - beat * 4,
      slopeL: look.slope[0],
      slopeR: look.slope[1],
      roll: look.roll * (seat === 1 ? -0.8 : 1) * (0.55 + 0.45 * sway) + shake * 5 + beat * 2,
      lift: HANDS[mood] && (isStill || age > HANDS_AFTER_MS) ? 1 : 0,
      sparks: PLAIN.has(mood) || (mood === "shock" && age >= SHOCK_MS && !isStill) ? 0 : 1,
    };
    for (const name of Object.keys(now) as (keyof typeof now)[]) now[name] = isStill ? aims[name] : now[name] + (aims[name] - now[name]) * step;
    let blink = 0;
    if (!isStill && at > blinkAt) {
      const part = (at - blinkAt) / BLINK_MS;
      blink = part < 1 ? Math.sin(part * Math.PI) : 0;
      if (part >= 1) blinkAt = at + (random() < 0.18 ? 120 : 1900 + random() * 3200);
    }
    if (!cue.isSpeaking) mouth = look.mouth === "ah" ? "rest" : look.mouth;
    else if (at - mouthAt >= MOUTH_MS) {
      mouth = spoken(cue.loudness, random);
      mouthAt = at;
    }
    const jolt = isStill ? 1 : along(JOLTS.has(mood) ? JOLT : POP, age);
    const typing = mood === "type" && !isStill ? Math.sin(at / 62) * 1.6 : 0;
    return {
      mood,
      turn,
      mouth,
      eye: Math.max(0, now.eye * (1 - blink)),
      gaze: [now.gazeX, now.gazeY],
      brow: [now.browL, now.browR],
      slope: [now.slopeL, now.slopeR],
      roll: now.roll,
      shift: [shake * 6, 1.4 * sway + shake * 3 + typing - giggle * 9 - beat * 5 + (1 - jolt) * 95],
      stretch: jolt + sway * 0.004 + beat * 0.02,
      hands: now.lift > 0.02 ? { ...raised, lift: now.lift } : null,
      sparks: now.sparks,
      beat: isStill ? STILL_BEAT : at / 105,
    };
  };
}
