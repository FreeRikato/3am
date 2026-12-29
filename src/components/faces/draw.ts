import type { Teammate } from "@/game/shapes";
import type { Mood, Mouth, Turn } from "./moods";

export const WIDTH = 420;
export const HEIGHT = 472;
export type Parts = Readonly<Record<Turn | "b" | "bg" | "palm" | "fist", HTMLImageElement>>;
type Pen = CanvasRenderingContext2D;
type Pair = readonly [number, number];
type Curve = readonly [number, number, number, number, number, number];
type Line = readonly [Pair, ...(Pair | Curve)[]];
type Fill = string | CanvasGradient;

export type Raised = { readonly part: "palm" | "fist"; readonly to: "sides" | "eyes" | "brow" | "chin"; readonly lift: number };

export type Pose = {
  readonly mood: Mood;
  readonly turn: Turn;
  readonly mouth: Mouth;
  readonly eye: number;
  readonly gaze: Pair;
  readonly brow: Pair;
  readonly slope: Pair;
  readonly roll: number;
  readonly shift: Pair;
  readonly stretch: number;
  readonly hands: Raised | null;
  readonly sparks: number;
  readonly beat: number;
};

const INK = "#231627";
const PUPIL = "#171124";
const CREAM = "#fff6df";
const TURNS: Record<Turn, Pair> = { f: [0, 0], l: [-10, 0], r: [10, 0], d: [-5, 9], u: [4, -8], a: [-16, -4], t: [15, 6] };
type Build = { readonly eyesApart: number; readonly eyesDown: number; readonly eye: Pair; readonly iris: number; readonly browsApart: number; readonly browsAt: number; readonly brow: Pair; readonly mouthAt: number; readonly cheek: Pair; readonly jaw: number };
const BUILDS: Record<Teammate, Build> = {
  selvam: { eyesApart: 48, eyesDown: 3, eye: [35, 32], iris: 18, browsApart: 49, browsAt: -46, brow: [31, 13], mouthAt: 77, cheek: [75, 47], jaw: 97 },
  karthik: { eyesApart: 47, eyesDown: 2, eye: [31, 28], iris: 17, browsApart: 49, browsAt: -49, brow: [28, 10], mouthAt: 81, cheek: [63, 53], jaw: 82 },
  divya: { eyesApart: 49, eyesDown: 3, eye: [34, 30], iris: 19.5, browsApart: 50, browsAt: -46, brow: [32, 8.7], mouthAt: 73, cheek: [69, 47], jaw: 87 },
};
const LINES: Partial<Record<Mouth, Line>> = {
  rest: [[-22, 0], [-6, 1, 7, 3, 22, -2]],
  frown: [[-27, 7], [-15, -7, 10, -11, 27, 4]],
  hmm: [[-23, 0], [-3, 5, 16, 2, 28, -5]],
  grim: [[-30, 1], [-4, -2, 15, 0, 31, 0]],
  smile: [[-37, -7], [-23, 15, 20, 21, 37, -8]],
  smirk: [[-24, 3], [-8, 13, 18, 12, 33, -11]],
  side: [[0, 3], [11, -2, 21, 3, 30, -5]],
  crook: [[-26, 4], [-8, -14, 7, 10, 29, -6]],
};
const round = (width: number, height: number): Line => [[-width, 1], [-width, -height * 1.37, width, -height * 1.37, width, 1], [width, height * 1.43, -width, height * 1.43, -width, 1]];
type Open = { readonly size: Pair; readonly shape: Line; readonly teeth: "none" | "top" | "both" };
const OH: Open = { size: [17, 22], shape: round(17, 22), teeth: "none" };
const OPEN: Partial<Record<Mouth, Open>> = {
  oh: OH,
  oo: { size: [12, 13], shape: round(12, 13), teeth: "none" },
  yawn: { size: [26, 30], shape: round(26, 30), teeth: "none" },
  panic: { size: [42, 26], shape: [[-42, 9], [-37, -32, -9, -21, 1, -24], [27, -29, 46, -11, 42, 16], [36, 35, 14, 14, -4, 19], [-27, 27, -45, 27, -42, 9]], teeth: "both" },
  yay: { size: [49, 29], shape: [[-49, -17], [-42, -21, -23, -13, 0, -14], [21, -14, 42, -24, 49, -19], [46, 2, 31, 33, 2, 33], [-28, 34, -46, 8, -49, -17]], teeth: "top" },
  ee: { size: [38, 14], shape: [[-38, -6], [-23, -15, 13, -6, 35, -13], [43, -6, 32, 13, -1, 13], [-22, 13, -39, 8, -38, -6]], teeth: "top" },
  teeth: { size: [41, 18], shape: [[-41, 8], [-37, -26, 33, -26, 41, 7], [42, 22, 23, 13, 1, 14], [-20, 15, -43, 24, -41, 8]], teeth: "both" },
  ah: { size: [35, 21], shape: [[-35, -10], [-29, -16, -6, -13, 5, -14], [23, -14, 29, -20, 35, -16], [37, 5, 20, 24, 2, 24], [-18, 24, -37, 12, -35, -10]], teeth: "top" },
};
const radians = (degrees: number) => (degrees * Math.PI) / 180;

function kept(pen: Pen, paint: () => void) {
  pen.save();
  paint();
  pen.restore();
}

function trace(pen: Pen, [[x, y], ...rest]: Line) {
  pen.beginPath();
  pen.moveTo(x, y);
  for (const part of rest) {
    if (part.length === 2) pen.lineTo(...part);
    else pen.bezierCurveTo(...part);
  }
}

type Ink = { readonly fill?: Fill; readonly line?: string; readonly width?: number };

function finish(pen: Pen, { fill, line, width = 1 }: Ink) {
  if (fill) {
    pen.fillStyle = fill;
    pen.fill();
  }
  if (line) {
    pen.strokeStyle = line;
    pen.lineWidth = width;
    pen.stroke();
  }
}

function shape(pen: Pen, line: Line, ink: Ink) {
  trace(pen, line);
  if (ink.fill) pen.closePath();
  finish(pen, ink);
}

function oval(pen: Pen, x: number, y: number, width: number, height: number, ink: Ink) {
  pen.beginPath();
  pen.ellipse(x, y, Math.max(0.01, width), Math.max(0.01, height), 0, 0, Math.PI * 2);
  finish(pen, ink);
}

function fade(pen: Pen, from: number, to: number, first: string, last: string): CanvasGradient {
  const colours = pen.createLinearGradient(0, from, 0, to);
  colours.addColorStop(0, first);
  colours.addColorStop(1, last);
  return colours;
}

type Star = { readonly x: number; readonly y: number; readonly size: number; readonly fill: string; readonly line?: string };

function star(pen: Pen, { x, y, size, fill, line }: Star) {
  pen.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const reach = point % 2 ? size * 0.48 : size;
    const angle = (point * Math.PI) / 5 - Math.PI / 2;
    pen.lineTo(x + reach * Math.cos(angle), y + reach * Math.sin(angle));
  }
  pen.closePath();
  finish(pen, { fill, line, width: 3 });
}

function eyeShape(width: number, height: number): Line {
  return [[-width, 3], [-width, -height * 0.85, -0.54 * width, -height, 0.06 * width, -height], [width * 0.87, -height, 1.05 * width, -0.58 * height, width, 2], [width * 0.91, height * 0.97, width * 0.67, height, width * 0.08, height], [-width * 0.67, height, -width, 0.74 * height, -width, 3]];
}

const GLAD: ReadonlySet<Mood> = new Set(["cheer", "happy", "laugh", "celebrate"]);
const RESTFUL: ReadonlySet<Mood> = new Set(["yawn", "relief", "phew", "proud"]);

function closedEye(pen: Pen, who: Teammate, mood: Mood, width: number) {
  const isGlad = GLAD.has(mood);
  const drop = isGlad ? -2 : 5;
  const bend = isGlad ? -24 : RESTFUL.has(mood) ? 15 : 10;
  shape(pen, [[-width * 0.81, drop], [-width * 0.4, bend, width * 0.47, bend, width * 0.82, drop - 2]], { line: INK, width: who === "divya" ? 7 : 7.6 });
  if (who === "divya") shape(pen, [[width * 0.65, drop - 2], [width, drop - 8]], { line: INK, width: 4.7 });
}

function openEye(pen: Pen, who: Teammate, { mood, gaze }: Pose, side: -1 | 1, opening: number) {
  const build = BUILDS[who];
  const isShocked = mood === "shock" || mood === "panic";
  const [width] = build.eye;
  const height = build.eye[1] * (isShocked ? 1.1 : 1);
  const lid = height * (1 - 2 * opening) * 0.78 - height * 0.17;
  const wide = eyeShape(width, Math.min(height * 1.12, height * opening));
  kept(pen, () => {
    if (opening < 1) {
      trace(pen, eyeShape(width, height));
      pen.clip();
      trace(pen, [[-width - 2, lid + 3], [-width * 0.55, lid - 5, width * 0.55, lid - 6, width + 2, lid + 1], [width + 2, height + 2], [-width - 2, height + 2]]);
      pen.closePath();
    } else trace(pen, wide);
    pen.fillStyle = CREAM;
    pen.fill();
    pen.clip();
    const iris = build.iris * (mood === "shock" ? 0.65 : mood === "panic" ? 0.59 : 1);
    const x = side * gaze[0] - 3.4;
    const y = gaze[1] - 1 + (opening < 0.6 ? 5 : 0) + (mood === "type" ? 3 : 0);
    oval(pen, x, y, iris * 0.85, iris * 1.13, { fill: PUPIL });
    oval(pen, x - 5 * side, y - 6, isShocked ? 3.2 : 4.6, isShocked ? 3.3 : 4.9, { fill: "#fffef3" });
    if (mood === "impressed" && who !== "selvam") star(pen, { x, y, size: iris * 0.88, fill: "#ffd84d" });
    if (who === "divya") oval(pen, x + 5 * side, y + 3, 2.3, 2.3, { fill: "#fff8c9" });
  });
  if (opening >= 1) shape(pen, [...wide], { line: INK, width: 3.9 });
  else shape(pen, [[-width, lid + 4], [-width, height * 0.91, -width * 0.65, height, 2, height], [width * 0.82, height, width, height * 0.67, width, lid + 2]], { line: INK, width: 3.2 });
  const reach = width * Math.min(1, Math.sqrt(Math.max(0.01, 1 - (lid / height) ** 2)) + 0.03);
  const [endX, endY] = opening < 1 ? [reach, lid + 1] : [width, 1];
  const top: Line = opening < 1 ? [[-reach, lid + 3], [-width * 0.4, lid - 4, width * 0.42, lid - 5, reach, lid + 1]] : [[-width, 2], [-width, -height * 1.5, width, -height * 1.5, width, 1]];
  shape(pen, top, { line: INK, width: who === "divya" ? 5.8 : 4.4 });
  if (who === "divya") shape(pen, [[endX - 10, endY - 6], [endX + 7, endY - 4, endX + 11, endY - 12, endX + 14, endY - 13], [endX + 11, endY - 1, endX + 6, endY + 5, endX - 2, endY + 6]], { fill: INK });
  if (who === "selvam" && !isShocked) shape(pen, [[-15, height + 5], [-6, height + 12, 10, height + 12, 17, height + 6]], { line: "#69233186", width: 3.1 });
}

function eyes(pen: Pen, who: Teammate, pose: Pose) {
  const { eyesApart, eyesDown, eye } = BUILDS[who];
  for (const side of [-1, 1] as const) {
    const droop = side === -1 ? (pose.mood === "confused" ? 0.66 : pose.mood === "talk" && who === "selvam" ? 0.88 : 1) : 1;
    const opening = pose.eye * droop * (pose.mood === "calm" && who === "selvam" ? 0.8 : 1);
    kept(pen, () => {
      pen.translate(side * eyesApart, eyesDown);
      pen.scale(side, 1);
      if (who === "divya") pen.rotate(-0.065);
      if (opening < 0.19) closedEye(pen, who, pose.mood, eye[0]);
      else openEye(pen, who, pose, side, opening);
    });
  }
}

function brows(pen: Pen, who: Teammate, { brow, slope }: Pose) {
  const { browsApart, browsAt, brow: size } = BUILDS[who];
  const [width, thickness] = size;
  for (const [index, side] of ([-1, 1] as const).entries()) {
    kept(pen, () => {
      pen.translate(side * browsApart, browsAt + (brow[index] ?? 0));
      pen.scale(side, 1);
      pen.rotate(radians((slope[index] ?? 0) * 1.54));
      shape(pen, [[-width, -3], [-5, -11], [width * 0.53, -10], [width + 6, 0], [width * 0.5, -2], [-width + 1, thickness * 0.67]], { fill: INK });
    });
  }
}

function glasses(pen: Pen) {
  for (const side of [-1, 1]) {
    kept(pen, () => {
      pen.scale(side, 1);
      shape(pen, [[85, -9], [99, -5], [104, 4]], { line: "#19192c", width: 8 });
      for (const [y, height, fill, line] of [[-31, 77, "#5511241a", "#6e252839"], [-35, 75, "#c7f8ff0a", "#182136"]] as const) {
        pen.beginPath();
        pen.roundRect(7, y, 85, height, 17);
        finish(pen, { fill, line, width: 8 });
      }
      shape(pen, [[68, -31], [82, -31, 87, -27, 88, -19]], { line: "#638294", width: 2.4 });
      oval(pen, 90, -9, 3, 2, { fill: "#ffba64" });
    });
  }
  shape(pen, [[-7, -4], [-4, -7, 4, -7, 7, -4]], { line: "#211b32", width: 7 });
}

function openMouth(pen: Pen, who: Teammate, { size: [width, height], shape: lips, teeth }: Open) {
  const isDivya = who === "divya";
  shape(pen, lips, { fill: fade(pen, -height, height, "#1e1021", "#531c2f"), line: isDivya ? "#952936" : "#381624", width: isDivya ? 6 : 4.5 });
  kept(pen, () => {
    trace(pen, lips);
    pen.closePath();
    pen.clip();
    oval(pen, 5, height * 1.09, width * 0.72, height * 0.65, { fill: fade(pen, height * 0.4, height * 1.7, "#f98477", "#df4356") });
    if (teeth === "top") shape(pen, [[-width, -height - 4], [width, -height - 4], [width, -height * 0.47], [width * 0.66, 0, -width * 0.57, 1, -width, -height * 0.36]], { fill: CREAM });
    if (teeth === "both") {
      shape(pen, [[-width, -height - 5], [width, -height - 5], [width, -2], [24, -14, -17, -9, -width, 0]], { fill: CREAM });
      shape(pen, [[-width, height], [width, height], [width, height - 15], [17, height - 11, -25, height - 17, -width, height - 9]], { fill: CREAM });
    }
  });
  shape(pen, lips, { line: INK, width: 4.1 });
}

function mouth(pen: Pen, who: Teammate, { mouth: key }: Pose) {
  kept(pen, () => {
    pen.translate(0, BUILDS[who].mouthAt);
    pen.scale(who === "divya" ? 1.025 : 1.09, 0.94);
    const line = LINES[key];
    if (!line) return openMouth(pen, who, OPEN[key] ?? OH);
    if (who === "divya") shape(pen, line, { line: "#a22e38", width: 11 });
    shape(pen, line, { line: "#371827", width: 6.1 });
    if (key === "grim") shape(pen, [[-9, 11], [9, 11]], { line: "#873531", width: 3 });
  });
}

const STUBBLE = Array.from({ length: 35 }, (_, index) => {
  const angle = 0.13 + (2.89 * index) / 35;
  const wobble = Math.sin(index * 12.9898) * 3;
  return { x: 81 * Math.cos(angle) + wobble, y: 66 + 58 * Math.sin(angle) + Math.cos(index * 78.233) * 3.5, lean: Math.sin(angle + 1.3) * 3, length: 5 + wobble * 0.6 };
}).filter(({ x, y }) => !(Math.abs(x) < 49 && y < 116) && !(x < -48 && y > 76));

function skin(pen: Pen, who: Teammate) {
  const [cheekX, cheekY] = BUILDS[who].cheek;
  for (const side of [-1, 1]) for (let index = 0; index < 3; index += 1) shape(pen, [[side * cheekX - 10 + index * 9, cheekY + 3], [side * cheekX - 5 + index * 9, cheekY - 5]], { line: "#b33a37a9", width: 3.8 });
  if (who === "selvam") for (const { x, y, lean, length } of STUBBLE) shape(pen, [[x, y], [x + lean, y - length]], { line: "#37132395", width: 3.3 });
  if (who === "divya") {
    oval(pen, 0, -43, 6.7, 7, { fill: "#9b102a", line: "#6a142555", width: 1.5 });
    oval(pen, -1, -45, 2.3, 2, { fill: "#ff854e" });
  }
}

type Reach = { readonly at: Pair; readonly lean: number; readonly size: number; readonly wave: Pair };
const REACHES: Record<Exclude<Raised["to"], "sides">, Reach> = {
  eyes: { at: [214, 222], lean: -58, size: 1.12, wave: [2, 2] },
  brow: { at: [262, 142], lean: -64, size: 0.92, wave: [24, 4] },
  chin: { at: [292, 330], lean: -38, size: 0.86, wave: [2, 5] },
};

function oneHand(pen: Pen, image: HTMLImageElement, { at: [x, y], lean, size, wave }: Reach, { lift, beat }: { readonly lift: number; readonly beat: number }) {
  const swing = Math.sin(beat * 0.55);
  const away = (1 - lift) * 300;
  kept(pen, () => {
    pen.translate(x + swing * wave[0] + away * 0.75, y + swing * wave[1] + away);
    pen.rotate(radians(lean));
    pen.scale(size, size);
    pen.drawImage(image, -240, -260, 480, 520);
  });
}

function hands(pen: Pen, who: Teammate, parts: Parts, { hands: raised, beat }: Pose) {
  if (!raised || raised.lift < 0.02) return;
  if (raised.to !== "sides") return oneHand(pen, parts[raised.part], REACHES[raised.to], { lift: raised.lift, beat });
  const { part, lift } = raised;
  const seat = who === "divya" ? 2 : who === "karthik" ? 1 : 0;
  for (const side of [-1, 1]) {
    if (part === "fist" && ((who === "selvam" && side === -1) || (who === "karthik" && side === 1))) continue;
    kept(pen, () => {
      const up = lift * (1 + 0.095 * Math.sin(beat + side));
      const x = (part === "palm" ? 50 : 55) + 11 * Math.cos(beat * side + 2 * seat);
      pen.translate(side === -1 ? x : WIDTH - x, 570 - up * (part === "palm" ? 203 : 239));
      pen.scale(-side * 0.81, 0.81);
      pen.rotate(radians(-10 + Math.sin(beat + 2 * side) * 10));
      pen.drawImage(parts[part], -240, -260, 480, 520);
    });
  }
}

const wrap = (value: number) => ((value % 1) + 1) % 1;

function scaledAt(pen: Pen, [x, y]: Pair, size: number, paint: () => void) {
  if (size < 0.02) return;
  kept(pen, () => {
    pen.translate(x, y);
    pen.scale(size, size);
    paint();
  });
}

function drop(pen: Pen) {
  shape(pen, [[0, -27], [5, -13, 16, -3, 16, 9], [16, 20, 9, 26, 0, 26], [-9, 26, -16, 20, -16, 9], [-16, -3, -5, -13, 0, -27]], { fill: "#8cebff", line: "#143656", width: 3.4 });
  shape(pen, [[-8, 9], [-8, 14, -5, 18, -1, 19]], { line: "#fff", width: 3.6 });
}

function onFace(pen: Pen, who: Teammate, { mood, sparks: strength, beat }: Pose) {
  if (strength < 0.02) return;
  const { eyesApart, eye, browsApart } = BUILDS[who];
  if (mood === "nervous") {
    const slide = wrap(beat * 0.035);
    scaledAt(pen, [browsApart + 43, -84 + slide * 46], strength * Math.min(1, slide * 7, (1 - slide) * 7) * 1.12, () => drop(pen));
  }
  if (mood === "sad") {
    const slide = wrap(beat * 0.03);
    scaledAt(pen, [-eyesApart - 8, eye[1] + 8 + slide * 42], strength * Math.min(1, slide * 6, (1 - slide) * 5) * 0.74, () => drop(pen));
  }
  if (mood === "laugh") {
    for (const side of [-1, 1]) {
      const spray = wrap(beat * 0.08 + (side + 1) * 0.22);
      const at: Pair = [side * (eyesApart + eye[0] + 7 + spray * 20), -3 - Math.sin(spray * Math.PI) * 15 + spray * 20];
      scaledAt(pen, at, strength * (1 - spray * 0.6) * 0.66, () => {
        pen.rotate(radians(side * -58));
        drop(pen);
      });
    }
  }
}

function impressedStars(pen: Pen, strength: number, beat: number) {
  for (const [index, [x, y, size]] of ([[42, 92, 25], [378, 78, 29], [388, 196, 17]] as const).entries()) {
    scaledAt(pen, [x, y], strength * (0.92 + 0.14 * Math.sin(beat * 0.9 + index * 2)), () => {
      pen.rotate(radians(Math.sin(beat * 0.4 + index) * 14));
      star(pen, { x: 0, y: 0, size, fill: "#ffd84d", line: INK });
    });
  }
}

function gleam(pen: Pen, strength: number, beat: number) {
  for (const [index, [x, y, size]] of ([[372, 104, 1.7], [394, 164, 0.9], [44, 128, 1.1]] as const).entries()) {
    scaledAt(pen, [x, y], strength * size * (0.88 + 0.16 * Math.sin(beat * 0.7 + index * 2)), () =>
      shape(pen, [[0, -20], [4, -4], [16, 0], [4, 5], [0, 21], [-4, 5], [-16, 0], [-4, -4]], { fill: "#fffde8", line: "#b7642d", width: 1.8 }));
  }
}

const PAPERS = ["#ffd84d", "#ff6f91", "#5fe0c4", "#7cb8ff", "#fff6df"] as const;

function confetti(pen: Pen, strength: number, beat: number) {
  for (let index = 0; index < 30; index += 1) {
    const spot = wrap(index * 0.618);
    const fall = wrap(index * 0.7549 + beat * (0.012 + (index % 4) * 0.003));
    const isMiddle = spot > 0.24 && spot < 0.76;
    const y = -20 + fall * (isMiddle ? 110 : HEIGHT);
    scaledAt(pen, [spot * WIDTH + Math.sin(beat * 0.3 + index) * 9, y], strength, () => {
      pen.rotate(beat * 0.16 + index * 1.7);
      pen.scale(1, 0.75 + 0.25 * Math.sin(beat * 0.35 + index));
      pen.beginPath();
      pen.roundRect(-12, -8, 24, 16, 3);
      finish(pen, { fill: PAPERS[index % PAPERS.length], line: "#23162766", width: 1.6 });
    });
  }
}

function sleepLetters(pen: Pen, strength: number, beat: number) {
  for (const letter of [0, 1, 2]) {
    const rise = wrap(beat * 0.018 + letter / 3);
    scaledAt(pen, [322 + rise * 62, 168 - rise * 130], strength * Math.min(1, (1 - rise) * 5, rise * 6) * (0.75 + rise * 0.85), () => {
      pen.rotate(radians(-10 + Math.sin(beat * 0.2 + letter) * 8));
      const zed: Line = [[-12, -14], [12, -14], [-12, 14], [13, 14]];
      shape(pen, zed, { line: INK, width: 13 });
      shape(pen, zed, { line: "#cfe8ff", width: 6.5 });
    });
  }
}

function puff(pen: Pen) {
  const lumps = [[0, 0, 15], [15, -8, 12], [16, 9, 11], [28, 1, 9]] as const;
  for (const [x, y, size] of lumps) oval(pen, x, y, size, size, { fill: INK, line: INK, width: 5 });
  for (const [x, y, size] of lumps) oval(pen, x, y, size, size, { fill: "#f4f7ff" });
}

function steam(pen: Pen, strength: number, beat: number) {
  for (const side of [-1, 1]) {
    const drift = wrap(beat * 0.045 + (side + 1) * 0.08);
    scaledAt(pen, [210 + side * (128 + drift * 30), 122 - drift * 46], strength * Math.min(1, drift * 5, (1 - drift) * 3), () => {
      pen.scale(side, 1);
      puff(pen);
    });
  }
}

function breath(pen: Pen, strength: number, beat: number) {
  const drift = wrap(beat * 0.03 + 0.2);
  scaledAt(pen, [158 - drift * 84, 326 + drift * 16], strength * Math.min(1, drift * 5, (1 - drift) * 3) * (0.8 + drift * 0.5), () => {
    pen.scale(-1, 1);
    puff(pen);
  });
}

function questionMark(pen: Pen, strength: number, beat: number) {
  scaledAt(pen, [368, 96], strength * (1.1 + 0.06 * Math.sin(beat * 0.5)), () => {
    pen.rotate(radians(9 + Math.sin(beat * 0.3) * 7));
    const hook: Line = [[-14, -15], [-12, -36, 18, -34, 15, -13], [13, -3, 0, -3, 0, 11]];
    shape(pen, hook, { line: INK, width: 15 });
    oval(pen, 0, 27, 8.5, 8.5, { fill: INK });
    shape(pen, hook, { line: "#ffd84d", width: 7.5 });
    oval(pen, 0, 27, 4.8, 4.8, { fill: "#ffd84d" });
  });
}

const STARS = [[35, 107], [377, 59], [383, 250], [52, 44], [42, 273], [353, 127]] as const;

function sparks(pen: Pen, { mood, sparks: strength, beat }: Pose) {
  if (strength < 0.02) return;
  for (const side of [-1, 1]) {
    if (mood === "shock") {
      for (const angle of [-37, -6, 23]) {
        kept(pen, () => {
          pen.translate(210 + 147 * side, 102);
          pen.scale(side * strength, strength);
          pen.rotate(radians(angle));
          shape(pen, [[8, 0], [43, -7], [45, 5]], { fill: "#ffe17b", line: INK, width: 2.8 });
        });
      }
    }
    if (mood === "panic") {
      for (const drop of [0, 1]) {
        const fall = (((beat * 0.2 + drop * 0.54 + side * 0.1) % 1) + 1) % 1;
        const size = strength * Math.sin(fall * Math.PI);
        kept(pen, () => {
          pen.translate(210 + side * (151 + 40 * fall), 129 - 72 * Math.sin(fall * 2));
          pen.scale(side * Math.max(0.01, size), Math.max(0.01, size));
          shape(pen, [[0, 0], [7, -26, 30, -32, 31, -20], [34, -8, 15, -7, 0, 0]], { fill: "#8cebff", line: "#143656", width: 2 });
          oval(pen, 24, -21, 3, 3, { fill: "#fff" });
        });
      }
    }
  }
  if (mood === "impressed") impressedStars(pen, strength, beat);
  if (mood === "proud") gleam(pen, strength, beat);
  if (mood === "celebrate") confetti(pen, strength, beat);
  if (mood === "yawn") sleepLetters(pen, strength, beat);
  if (mood === "annoyed") steam(pen, strength, beat);
  if (mood === "phew") breath(pen, strength, beat);
  if (mood === "suspicious") questionMark(pen, strength, beat);
  if (mood !== "cheer") return;
  for (const [index, [x, y]] of STARS.entries()) {
    kept(pen, () => {
      const size = (0.83 + 0.4 * Math.sin(1.5 * beat + index)) * strength;
      pen.translate(x, y + 9 * Math.cos(beat + index));
      pen.scale(size, size);
      shape(pen, [[0, -20], [4, -4], [16, 0], [4, 5], [0, 21], [-4, 5], [-16, 0], [-4, -4]], { fill: index % 2 ? "#ffeb91" : "#fffde8", line: "#b7642d", width: 1.6 });
    });
  }
}

export function drawFace(pen: Pen, who: Teammate, parts: Parts, pose: Pose) {
  const [x, y] = pose.shift;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  pen.drawImage(parts.bg, 0, 0, WIDTH, HEIGHT);
  kept(pen, () => {
    pen.translate(210 + x * 0.38, 224 + y * 0.28);
    pen.scale(1.17, 1.05);
    pen.drawImage(parts.b, -240, -260, 480, 520);
  });
  kept(pen, () => {
    pen.translate(210 + x, 232 + y);
    pen.rotate(radians(pose.roll));
    pen.scale(1 / pose.stretch ** 0.75, pose.stretch);
    pen.drawImage(parts[pose.turn], -240, -260, 480, 520);
    for (let row = 0; row < 5; row += 1) for (let dot = 0; dot < 6 - row; dot += 1) oval(pen, BUILDS[who].jaw - dot * 5.4 - row * 1.5, 49 + row * 6, 1.6, 1.6, { fill: "#79203a52" });
    const [yaw, pitch] = TURNS[pose.turn];
    pen.translate(Math.sin(radians(yaw)) * 93, Math.sin(radians(pitch)) * 93);
    pen.scale(Math.cos(radians(yaw)) * (1 - Math.abs(yaw) * 0.003), Math.cos(radians(pitch)));
    skin(pen, who);
    eyes(pen, who, pose);
    brows(pen, who, pose);
    if (who === "karthik") glasses(pen);
    mouth(pen, who, pose);
    onFace(pen, who, pose);
  });
  hands(pen, who, parts, pose);
  sparks(pen, pose);
}
