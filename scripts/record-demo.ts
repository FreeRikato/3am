import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";
import { pretendVoice } from "@/game/voice/fake";
import type { Sound } from "@/game/shapes";
import { openPrinter } from "./demo/cards";
import { cutCard, cutClip, joinClips } from "./demo/cut";
import { BANDS, bandFor, CLOSING, LEVEL_SCREENS, narration, ORDER, PROBLEM, RECORDED_AFRESH, TURNS, voiceOverFor, type Band, type Card, type Spoken, type Turn, type Words } from "./demo/story";
import { openTake, scrollTo, type Said, type Span, type Take } from "./demo/take";
import { openSarvam, spendReport } from "./sarvam";

const CUTS_AT_ONCE = 3;
const SHOWN_BEFORE_ANSWER = 1.5;
const LEADER = "Rikato";

const keptVoices = process.env.DEMO_VOICES;
const isRehearsal = process.env.PRETEND_SARVAM === "1";
const isPretend = isRehearsal || keptVoices !== undefined;
const silentSite = "http://127.0.0.1:3096";
const site = isPretend ? silentSite : (process.env.SITE_URL ?? "http://127.0.0.1:3092");
const film = process.env.DEMO_FILE ?? join(process.cwd(), ".sarvam", isRehearsal ? "demo-pretend.mp4" : "demo.mp4");
const folder = mkdtempSync(join(tmpdir(), "3am-demo-"));

const sarvam = isRehearsal ? null : openSarvam({ paceMs: 300 });
async function voiceOf({ text, code, voiceId }: Words): Promise<Sound> {
  const sound = sarvam ? await sarvam.speak({ text, language: code, voiceId }) : await pretendVoice.speak({ text, who: "selvam", language: "english" });
  if (!sound) throw new Error(`No voice for "${text}"`);
  return sound;
}
const hum = async ({ text }: Words): Promise<Sound> => {
  const sound = await pretendVoice.speak({ text, who: "selvam", language: "english" });
  if (!sound) throw new Error("No hum");
  return sound;
};

const serve = (address: string, pretend: "0" | "1") =>
  spawn("node_modules/.bin/next", ["start", "--hostname", "127.0.0.1", "--port", new URL(address).port], {
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", PRETEND_SARVAM: pretend },
    stdio: ["ignore", "ignore", "inherit"],
  });
const servers = [serve(silentSite, "1"), ...(isPretend || process.env.SITE_URL ? [] : [serve(site, "0")])];
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });

type Clip = { readonly name: string; readonly take: Take; readonly span: Span; readonly band: Band };
type Cue = Omit<Clip, "take">;

function cuesFor(name: string, turn: Turn, language: Spoken, { from, to, saidBy, answeredAt }: Said, isWhole = false): Cue[] {
  const band = bandFor(turn, language);
  const asked = { from: from - 0.15, to: saidBy + 0.4 };
  const answered = { from: answeredAt - SHOWN_BEFORE_ANSWER, to: to + (turn.then === "rings again" ? -4.2 : turn.then === "ended" ? -0.8 : 0) };
  if (isWhole || answered.from <= asked.to) return [{ name, band, span: { from: asked.from, to: answered.to } }];
  return [{ name, band, span: asked }, { name: `${name}-answer`, band, span: answered }];
}

const openScene = (language: Spoken) => openTake({ browser, site, language, isPretend, voiceOf: isPretend ? hum : voiceOf, folder: join(folder, language) });
const withTake = (cues: readonly Cue[], take: Take) => cues.map((cue): Clip => ({ ...cue, take }));

async function playShort(language: Spoken, turn: Turn): Promise<Clip[]> {
  const scene = await openScene(language);
  await scene.wake();
  await scene.rename();
  await scene.pickUp();
  const cues = cuesFor(language, turn, language, await scene.say(turn));
  await scene.page.waitForTimeout(600);
  return withTake(cues, await scene.stop());
}

async function showLevels(): Promise<Clip[]> {
  const clips: Clip[] = [];
  for (const { name, choice, ask, band } of LEVEL_SCREENS) {
    const scene = await openTake({ browser, site: silentSite, language: "english", isPretend: true, voiceOf: hum, folder: join(folder, name) });
    const cues: Cue[] = [];
    await scene.wake();
    if (clips.length === 0) {
      await scene.page.waitForTimeout(2500);
      const span = await scene.during(async () => {
        await scene.page.waitForTimeout(1300);
        for (const level of LEVEL_SCREENS) {
          await scene.choose(level.choice);
          await scene.page.waitForTimeout(900);
        }
      });
      cues.push({ name: "levels", span, band: BANDS.levels });
    }
    await scene.choose(choice);
    await scene.pickUp();
    const { answeredAt } = await scene.type(ask);
    cues.push({ name, span: { from: answeredAt, to: answeredAt + 2.4 }, band });
    clips.push(...withTake(cues, await scene.stop()));
  }
  return clips;
}

async function playTamil() {
  const scene = await openScene("tamil");
  const cues: Cue[] = [];
  const woke = await scene.wake();
  await scene.page.waitForTimeout(3200);
  const renamed = await scene.rename();
  const picked = await scene.pickUp();
  cues.push({ name: "ring", span: { from: woke.from - 0.4, to: renamed.from }, band: BANDS.ring });
  cues.push({ name: "rename", span: { from: renamed.from, to: picked.from }, band: BANDS.rename });
  cues.push({ name: "opening", span: { from: picked.from + 1.4, to: picked.to }, band: BANDS.opening });
  cues.push(...cuesFor("space", TURNS.space, "tamil", await scene.say(TURNS.space), true));
  cues.push(...cuesFor("only-logs", TURNS.onlyLogs, "tamil", await scene.say(TURNS.onlyLogs)));
  const early = await scene.say(TURNS.yesTooEarly);
  cues.push(...cuesFor("yes-too-early", TURNS.yesTooEarly, "tamil", early));
  await scene.page.waitForTimeout(3600);
  cues.push({ name: "rings-again", span: { from: early.to - 0.3, to: early.to + 3.4 }, band: BANDS.ringsAgain });
  await scene.pickUp();
  const hungUp = await scene.hangUp();
  cues.push({ name: "one-star", span: { from: hungUp.to - 2.1, to: hungUp.to }, band: BANDS.oneStar });
  const back = await scene.rewind();
  cues.push({ name: "rewind", span: { from: back.from, to: back.to - 1.2 }, band: BANDS.oneStar });
  cues.push(...cuesFor("cause", TURNS.cause, "tamil", await scene.say(TURNS.cause)));
  cues.push(...cuesFor("whole-fix", TURNS.wholeFix, "tamil", await scene.say(TURNS.wholeFix)));
  cues.push(...cuesFor("yes-at-last", TURNS.yesAtLast, "tamil", await scene.say(TURNS.yesAtLast)));
  const ending = await scene.during(async () => {
    await scene.page.waitForTimeout(3000);
    await scrollTo(scene.page, scene.page.getByRole("heading", { name: "Skill card" }));
    await scene.page.waitForTimeout(1800);
    await scrollTo(scene.page, scene.page.getByRole("region", { name: "Leaderboard" }), "end");
    await scene.page.waitForTimeout(2600);
  });
  cues.push({ name: "ending", span: ending, band: BANDS.ending });
  return withTake(cues, await scene.stop());
}

async function putOneScoreOnTheBoard() {
  const send = async (path: string, body: object) => (await fetch(`${silentSite}/api/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).text();
  const callId = /"callId":"([^"]+)"/.exec(await send("turn", { do: "start", language: "tamil", hints: true }))?.[1];
  for (const [index, text] of ["turn debug off", "delete the old logs", "yes"].entries()) await send("turn", { do: "say", callId, turn: index + 1, text });
  console.log(`Board: ${(await send("board", { callId, nickname: LEADER })).slice(0, 160)}`);
}

type Piece = { readonly name: string; readonly file: string; cut(): Promise<number> };

async function layOut(clips: readonly Clip[]): Promise<readonly Piece[]> {
  const printer = await openPrinter({ browser, site });
  const at = (name: string) => join(folder, name);
  async function voiceFile(name: string, words: Words): Promise<string> {
    const { audio, mimeType } = await voiceOf(words);
    const file = at(`${name}.${mimeType === "audio/wav" ? "wav" : "mp3"}`);
    writeFileSync(file, Buffer.from(audio, "base64"));
    return file;
  }
  async function cardPiece(card: Card, quietAfter: number): Promise<Piece> {
    const voice = await voiceFile(card.name, narration(card.narrator));
    const picture = await printer.card(card, at(`${card.name}.png`));
    const file = at(`${card.name}.mov`);
    return { name: card.name, file, cut: () => cutCard({ picture, voice, quietBefore: 0.4, quietAfter, file }) };
  }
  const pieces = [await cardPiece(PROBLEM, 0.3)];
  for (const { name, take, span, band } of clips) {
    const picture = await printer.band(band, at(`${name}.png`));
    const words = voiceOverFor(name);
    const voiceOver = words && (await voiceFile(name, words));
    const file = at(`${name}.mov`);
    pieces.push({ name, file, cut: () => cutClip({ take, span, band: picture, voiceOver, file }) });
  }
  pieces.push(await cardPiece(CLOSING, 1.5));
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
  await joinClips({ clips: pieces.map(({ file }) => file), list: join(folder, "film.txt"), film });
  let at = 0;
  for (const piece of pieces) {
    const seconds = lengths.get(piece) ?? 0;
    console.log(`${at.toFixed(1).padStart(6)} s  ${piece.name} (${seconds.toFixed(1)} s)`);
    at += seconds;
  }
  console.log(`${at.toFixed(1)} s in all: ${film}\nThe pieces are in ${folder}`);
}

const clipsIn = (from: string): readonly Clip[] => JSON.parse(readFileSync(join(from, "clips.json"), "utf8"));

async function record(): Promise<readonly Clip[]> {
  if (isPretend) await putOneScoreOnTheBoard();
  const playRest = async () => [
    ...(await showLevels()),
    ...(keptVoices ? [] : [...(await playShort("hindi", TURNS.keep)), ...(await playShort("english", TURNS.errors)), ...(await playShort("telugu", TURNS.causeInTelugu))]),
  ];
  const played = (await Promise.all([playTamil(), playRest()])).flat();
  writeFileSync(join(folder, "clips.json"), JSON.stringify(played));
  return keptVoices ? [...played.filter(({ name }) => RECORDED_AFRESH.has(name)), ...clipsIn(keptVoices)] : played;
}

try {
  for (const address of new Set([silentSite, site])) while (!(await fetch(address).catch(() => null))?.ok) await new Promise((done) => setTimeout(done, 200));
  const clips = process.env.DEMO_TAKE ? clipsIn(process.env.DEMO_TAKE) : await record();
  await cutAll(await layOut(ORDER.flatMap((name) => clips.find((clip) => clip.name === name) ?? [])));
} finally {
  await browser.close();
  for (const server of servers) server.kill();
  if (sarvam) console.log(spendReport());
}
