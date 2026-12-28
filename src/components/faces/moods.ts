export type Mouth = "rest" | "frown" | "hmm" | "grim" | "smile" | "side" | "crook" | "oh" | "oo" | "yawn" | "panic" | "yay" | "ee" | "teeth" | "ah";
export type Turn = "f" | "l" | "r" | "d" | "u" | "a" | "t";
export type Mood = "calm" | "listen" | "worried" | "talk" | "think" | "type" | "shock" | "panic" | "confused" | "relief" | "cheer" | "happy" | "yawn" | "annoyed";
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
};
