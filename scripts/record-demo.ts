import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";
import { pretendVoice } from "@/game/voice/fake";
import type { Sound } from "@/game/shapes";
import { openPrinter } from "./demo/cards";
import { cutCard, cutClip, joinClips } from "./demo/cut";
import { BANDS, bandFor, CLOSING, narration, PROBLEM, TURNS, type Band, type Card, type Spoken, type Turn, type Words } from "./demo/story";
import { openTake, scrollTo, type Span, type Take } from "./demo/take";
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

const cueFor = (name: string, turn: Turn, language: Spoken, { from, to }: Span): Cue => ({ name, span: { from: from - 0.15, to: to + 0.35 }, band: bandFor(turn, language) });
const openScene = (language: Spoken) => openTake({ browser, site, language, isPretend, voiceOf, folder: join(folder, language) });

async function playShort(language: Spoken, turn: Turn): Promise<Clip[]> {
  const scene = await openScene(language);
  await scene.wake();
  await scene.pickUp();
  const cue = cueFor(language, turn, language, await scene.say(turn));
  await scene.page.waitForTimeout(600);
  const take = await scene.stop();
  return [{ ...cue, take }];
}

async function playTamil() {
  const scene = await openScene("tamil");
  const cues: Cue[] = [];
  const woke = await scene.wake();
  await scene.page.waitForTimeout(4200);
  const picked = await scene.pickUp();
  cues.push({ name: "ring", span: { from: woke.from - 0.6, to: picked.from }, band: BANDS.ring });
  cues.push({ name: "opening", span: picked, band: BANDS.opening });
  cues.push(cueFor("space", TURNS.space, "tamil", await scene.say(TURNS.space)));
  cues.push(cueFor("only-logs", TURNS.onlyLogs, "tamil", await scene.say(TURNS.onlyLogs)));
  const early = await scene.say(TURNS.yesTooEarly);
  cues.push({ ...cueFor("yes-too-early", TURNS.yesTooEarly, "tamil", early), span: { from: early.from - 0.15, to: early.to - 1.2 } });
  await scene.page.waitForTimeout(3600);
  cues.push({ name: "rings-again", span: { from: early.to - 1.2, to: early.to + 3.4 }, band: BANDS.ringsAgain });
  await scene.pickUp();
  const hungUp = await scene.hangUp();
  cues.push({ name: "one-star", span: { from: hungUp.to - 1.4, to: hungUp.to }, band: BANDS.oneStar });
  const back = await scene.rewind();
  cues.push({ name: "rewind", span: back, band: BANDS.oneStar });
  cues.push(cueFor("whole-fix", TURNS.wholeFix, "tamil", await scene.say(TURNS.wholeFix)));
  const fixed = await scene.say(TURNS.yesAtLast);
  cues.push({ ...cueFor("yes-at-last", TURNS.yesAtLast, "tamil", fixed), span: { from: fixed.from - 0.15, to: fixed.to } });
  const ending = await scene.during(async () => {
    await scene.page.waitForTimeout(2600);
    await scrollTo(scene.page, scene.page.getByRole("heading", { name: "Skill card" }));
    await scene.page.waitForTimeout(5500);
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

try {
  while (!(await fetch(site).catch(() => null))?.ok) await new Promise((done) => setTimeout(done, 200));
  const [tamil, hindi, english] = await Promise.all([playTamil(), playShort("hindi", TURNS.keep), playShort("english", TURNS.notes)]);
  const wrongMove = tamil.findIndex(({ name }) => name === "only-logs");
  await cutAll(await layOut([...tamil.slice(0, wrongMove), ...hindi, ...english, ...tamil.slice(wrongMove)]));
} finally {
  await browser.close();
  server?.kill();
  if (sarvam) console.log(spendReport());
}
