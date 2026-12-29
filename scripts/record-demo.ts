import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";
import { pretendVoice } from "@/game/voice/fake";
import type { Sound } from "@/game/shapes";
import { openPrinter } from "./demo/cards";
import { cutCard, cutClip, joinClips } from "./demo/cut";
import { BANDS, bandFor, CLOSING, narration, PROBLEM, TURNS, type Band, type Card, type Spoken, type Turn, type Words } from "./demo/story";
import { openTake, scrollTo, type Said, type Span, type Take } from "./demo/take";
import { openSarvam, spendReport } from "./sarvam";

const PORT = 3092;
const CUTS_AT_ONCE = 3;
const site = process.env.SITE_URL ?? `http://127.0.0.1:${PORT}`;
const isPretend = process.env.PRETEND_SARVAM === "1";
const film = process.env.DEMO_FILE ?? join(process.cwd(), ".sarvam", isPretend ? "demo-pretend.mp4" : "demo.mp4");
const folder = mkdtempSync(join(tmpdir(), "3am-demo-"));

const sarvam = isPretend ? null : openSarvam({ paceMs: 300 });
async function voiceOf({ text, code, voiceId }: Words): Promise<Sound> {
  const sound = sarvam ? await sarvam.speak({ text, language: code, voiceId }) : await pretendVoice.speak({ text, who: "selvam", language: "english" });
  if (!sound) throw new Error(`No voice for "${text}"`);
  return sound;
}

const server = process.env.SITE_URL
  ? null
  : spawn("node_modules/.bin/next", ["start", "--hostname", "127.0.0.1", "--port", String(PORT)], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "ignore", "inherit"] });
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });

type Clip = { readonly name: string; readonly take: Take; readonly span: Span; readonly band: Band };
type Cue = Omit<Clip, "take">;

const SHOWN_BEFORE_ANSWER = 1.5;

function cuesFor(name: string, turn: Turn, language: Spoken, { from, to, saidBy, answeredAt }: Said, isWhole = false): Cue[] {
  const band = bandFor(turn, language);
  const asked = { from: from - 0.15, to: saidBy + 0.4 };
  const answered = { from: answeredAt - SHOWN_BEFORE_ANSWER, to: to + (turn.then === "rings again" ? -1.2 : turn.then === "ended" ? 0 : 0.35) };
  if (isWhole || answered.from <= asked.to) return [{ name, band, span: { from: asked.from, to: answered.to } }];
  return [{ name, band, span: asked }, { name: `${name}-answer`, band, span: answered }];
}
const openScene = (language: Spoken) => openTake({ browser, site, language, isPretend, voiceOf, folder: join(folder, language) });

async function playShort(language: Spoken, turn: Turn): Promise<Clip[]> {
  const scene = await openScene(language);
  await scene.wake();
  await scene.rename();
  await scene.pickUp();
  const cues = cuesFor(language, turn, language, await scene.say(turn));
  await scene.page.waitForTimeout(600);
  const take = await scene.stop();
  return cues.map((cue): Clip => ({ ...cue, take }));
}

async function playTamil() {
  const scene = await openScene("tamil");
  const cues: Cue[] = [];
  const woke = await scene.wake();
  await scene.page.waitForTimeout(3600);
  const renamed = await scene.rename();
  const picked = await scene.pickUp();
  cues.push({ name: "ring", span: { from: woke.from - 0.6, to: renamed.from }, band: BANDS.ring });
  cues.push({ name: "rename", span: { from: renamed.from, to: picked.from }, band: BANDS.rename });
  cues.push({ name: "opening", span: picked, band: BANDS.opening });
  cues.push(...cuesFor("space", TURNS.space, "tamil", await scene.say(TURNS.space), true));
  cues.push(...cuesFor("only-logs", TURNS.onlyLogs, "tamil", await scene.say(TURNS.onlyLogs)));
  const early = await scene.say(TURNS.yesTooEarly);
  cues.push(...cuesFor("yes-too-early", TURNS.yesTooEarly, "tamil", early));
  await scene.page.waitForTimeout(3600);
  cues.push({ name: "rings-again", span: { from: early.to - 1.2, to: early.to + 3.4 }, band: BANDS.ringsAgain });
  await scene.pickUp();
  const hungUp = await scene.hangUp();
  cues.push({ name: "one-star", span: { from: hungUp.to - 2.1, to: hungUp.to }, band: BANDS.oneStar });
  const back = await scene.rewind();
  cues.push({ name: "rewind", span: back, band: BANDS.oneStar });
  cues.push(...cuesFor("cause", TURNS.cause, "tamil", await scene.say(TURNS.cause)));
  cues.push(...cuesFor("whole-fix", TURNS.wholeFix, "tamil", await scene.say(TURNS.wholeFix)));
  cues.push(...cuesFor("yes-at-last", TURNS.yesAtLast, "tamil", await scene.say(TURNS.yesAtLast)));
  const ending = await scene.during(async () => {
    await scene.page.waitForTimeout(2600);
    await scrollTo(scene.page, scene.page.getByRole("heading", { name: "Skill card" }));
    await scene.page.waitForTimeout(4200);
  });
  cues.push({ name: "ending", span: ending, band: BANDS.ending });
  const take = await scene.stop();
  return cues.map((cue): Clip => ({ ...cue, take }));
}

type Piece = { readonly name: string; readonly file: string; cut(): Promise<number> };

async function layOut(clips: readonly Clip[]): Promise<readonly Piece[]> {
  const printer = await openPrinter({ browser, site });
  const at = (name: string) => join(folder, name);
  async function cardPiece(card: Card, quietAfter: number): Promise<Piece> {
    const { audio, mimeType } = await voiceOf(narration(card.narrator));
    const voice = at(`${card.name}.${mimeType === "audio/wav" ? "wav" : "mp3"}`);
    writeFileSync(voice, Buffer.from(audio, "base64"));
    const picture = await printer.card(card, at(`${card.name}.png`));
    const file = at(`${card.name}.mov`);
    return { name: card.name, file, cut: () => cutCard({ picture, voice, quietBefore: 0.6, quietAfter, file }) };
  }
  const pieces = [await cardPiece(PROBLEM, 0.5)];
  for (const { name, take, span, band } of clips) {
    const picture = await printer.band(band, at(`${name}.png`));
    const file = at(`${name}.mov`);
    pieces.push({ name, file, cut: () => cutClip({ take, span, band: picture, file }) });
  }
  pieces.push(await cardPiece(CLOSING, 3));
  await printer.close();
  return pieces;
}

async function cutAll(pieces: readonly Piece[]) {
  const lengths = new Map<Piece, number>();
  const waiting = [...pieces];
  const cutNext = async (): Promise<void> => {
    const piece = waiting.shift();
    if (!piece) return;
    lengths.set(piece, await piece.cut());
    return cutNext();
  };
  await Promise.all(Array.from({ length: CUTS_AT_ONCE }, cutNext));
  mkdirSync(dirname(film), { recursive: true });
  await joinClips(pieces.map(({ file }) => file), film);
  let at = 0;
  for (const piece of pieces) {
    const seconds = lengths.get(piece) ?? 0;
    console.log(`${at.toFixed(1).padStart(6)} s  ${piece.name} (${seconds.toFixed(1)} s)`);
    at += seconds;
  }
  console.log(`${at.toFixed(1)} s in all: ${film}\nThe pieces are in ${folder}`);
}

async function record(): Promise<readonly Clip[]> {
  const playShorts = async () => [
    ...(await playShort("hindi", TURNS.keep)),
    ...(await playShort("english", TURNS.errors)),
    ...(await playShort("telugu", TURNS.causeInTelugu)),
  ];
  const [tamil, shorts] = await Promise.all([playTamil(), playShorts()]);
  const wrongMove = tamil.findIndex(({ name }) => name === "only-logs");
  const clips = [...tamil.slice(0, wrongMove), ...shorts, ...tamil.slice(wrongMove)];
  writeFileSync(join(folder, "clips.json"), JSON.stringify(clips));
  return clips;
}

const recorded = (from: string): readonly Clip[] => JSON.parse(readFileSync(join(from, "clips.json"), "utf8"));

try {
  while (!(await fetch(site).catch(() => null))?.ok) await new Promise((done) => setTimeout(done, 200));
  await cutAll(await layOut(process.env.DEMO_TAKE ? recorded(process.env.DEMO_TAKE) : await record()));
} finally {
  await browser.close();
  server?.kill();
  if (sarvam) console.log(spendReport());
}
