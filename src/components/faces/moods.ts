import type { Teammate } from "@/game/shapes";

export type Mouth = "rest" | "frown" | "hmm" | "grim" | "smile" | "side" | "crook" | "oh" | "oo" | "yawn" | "panic" | "yay" | "ee" | "teeth" | "ah" | "smirk";
export type Turn = "f" | "l" | "r" | "d" | "u" | "a" | "t";
export type Mood = "calm" | "listen" | "worried" | "talk" | "think" | "type" | "shock" | "panic" | "confused" | "relief" | "cheer" | "happy" | "yawn" | "annoyed" | "phew" | "proud" | "facepalm" | "laugh" | "nervous" | "impressed" | "suspicious" | "celebrate" | "sad" | "eager";
type Pair = readonly [number, number];
export type Look = { readonly eye: number; readonly gaze: Pair; readonly brow: Pair; readonly slope: Pair; readonly mouth: Mouth; readonly turns: readonly [Turn, ...Turn[]]; readonly roll: number };

export const LOOKS: Record<Mood, Look> = {
  calm: { eye: 0.86, gaze: [0, 0], brow: [-2, 0], slope: [2, 0], mouth: "rest", turns: ["f", "l", "f", "r"], roll: 2 },
  listen: { eye: 0.85, gaze: [-7, -2], brow: [-5, -1], slope: [4, 0], mouth: "hmm", turns: ["l", "f"], roll: -5 },
  worried: { eye: 0.81, gaze: [-5, 2], brow: [-4, -3], slope: [12, 12], mouth: "frown", turns: ["l", "f"], roll: 5 },
  talk: { eye: 0.81, gaze: [-4, 0], brow: [1, -5], slope: [-7, 5], mouth: "ah", turns: ["l", "f", "d", "f"], roll: -3 },
  think: { eye: 0.73, gaze: [8, -8], brow: [6, -6], slope: [-10, 6], mouth: "side", turns: ["r", "t"], roll: 7 },
  type: { eye: 0.72, gaze: [-3, 11], brow: [4, 4], slope: [-6, -6], mouth: "rest", turns: ["d"], roll: 1 },
  shock: { eye: 1.19, gaze: [0, -1], brow: [-10, -11], slope: [4, 4], mouth: "oh", turns: ["u", "f"], roll: 2 },
  panic: { eye: 1.16, gaze: [2, 0], brow: [-8, -6], slope: [13, 13], mouth: "panic", turns: ["f", "l", "r"], roll: 5 },
  confused: { eye: 0.89, gaze: [-6, -3], brow: [7, -8], slope: [-12, 7], mouth: "crook", turns: ["t", "r"], roll: -9 },
  relief: { eye: 0, gaze: [0, 0], brow: [-4, -4], slope: [7, 7], mouth: "smile", turns: ["d", "f"], roll: 4 },
  cheer: { eye: 0, gaze: [0, 0], brow: [-6, -6], slope: [-2, -2], mouth: "yay", turns: ["u", "f"], roll: 6 },
  happy: { eye: 1, gaze: [-1, -2], brow: [-6, -6], slope: [1, 2], mouth: "smile", turns: ["f", "l", "f", "r"], roll: 4 },
  yawn: { eye: 0.15, gaze: [0, -3], brow: [-5, -5], slope: [8, 8], mouth: "yawn", turns: ["u", "f"], roll: -5 },
  annoyed: { eye: 0.52, gaze: [7, -2], brow: [6, 6], slope: [-10, -10], mouth: "grim", turns: ["l", "f"], roll: 3 },
  phew: { eye: 0, gaze: [0, 0], brow: [-9, -9], slope: [13, 13], mouth: "oo", turns: ["u", "f"], roll: 6 },
  proud: { eye: 0, gaze: [0, 0], brow: [-9, -9], slope: [-3, -3], mouth: "smirk", turns: ["u"], roll: -8 },
  facepalm: { eye: 0, gaze: [0, 0], brow: [4, 4], slope: [9, 9], mouth: "grim", turns: ["d"], roll: 8 },
  laugh: { eye: 0, gaze: [0, 0], brow: [-9, -9], slope: [7, 7], mouth: "yay", turns: ["u", "l", "u", "r"], roll: 9 },
  nervous: { eye: 0.92, gaze: [10, 3], brow: [-7, -4], slope: [15, 13], mouth: "teeth", turns: ["l", "f"], roll: -4 },
  impressed: { eye: 1.1, gaze: [0, -1], brow: [-15, -15], slope: [2, 2], mouth: "yay", turns: ["f", "u"], roll: 3 },
  suspicious: { eye: 0.4, gaze: [9, 0], brow: [9, -9], slope: [-15, 5], mouth: "side", turns: ["l", "f"], roll: -6 },
  celebrate: { eye: 0, gaze: [0, 0], brow: [-10, -10], slope: [1, 1], mouth: "yay", turns: ["u", "l", "f", "r"], roll: 9 },
  sad: { eye: 0.72, gaze: [0, 9], brow: [-3, -3], slope: [19, 19], mouth: "frown", turns: ["d"], roll: 6 },
  eager: { eye: 1.04, gaze: [-3, -1], brow: [-10, -10], slope: [2, 2], mouth: "smile", turns: ["f", "l"], roll: -4 },
};

const OWN: Record<Teammate, Partial<Record<Mood, Partial<Look>>>> = {
  selvam: {
    shock: { eye: 1.02, brow: [-2, -12], slope: [-5, 6], mouth: "hmm", turns: ["f"], roll: -3 },
    panic: { eye: 1.06, mouth: "teeth", roll: 2 },
    proud: { brow: [-2, -10], roll: -5 },
    impressed: { eye: 0.84, brow: [1, -17], slope: [-3, 4], mouth: "smirk", turns: ["l", "f"], roll: -6 },
    nervous: { eye: 0.72, mouth: "grim" },
    laugh: { mouth: "ee", roll: 5 },
    celebrate: { mouth: "ee", roll: 5 },
    eager: { eye: 0.88, brow: [-1, -11], slope: [-2, 4], mouth: "hmm", roll: -6 },
    sad: { eye: 0.55, slope: [14, 14] },
  },
  karthik: {
    shock: { slope: [13, 13], roll: 5 },
    eager: { slope: [9, 9], mouth: "ee", brow: [-7, -7] },
    impressed: { slope: [9, 9], mouth: "oh" },
    listen: { slope: [7, 4], brow: [-6, -3] },
    happy: { eye: 0.92, slope: [6, 6] },
  },
  divya: {
    shock: { eye: 1.24, mouth: "yawn", roll: -5 },
    listen: { eye: 0.97, brow: [-8, -5], mouth: "smile", roll: 6 },
    proud: { mouth: "smile", roll: 8 },
    happy: { eye: 1.04, brow: [-9, -9] },
    sad: { eye: 0.82, slope: [21, 21] },
  },
};

export const lookOf = (who: Teammate, mood: Mood): Look => ({ ...LOOKS[mood], ...OWN[who][mood] });
