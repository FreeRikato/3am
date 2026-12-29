import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Browser, type Page } from "@playwright/test";
import { z } from "zod";
import type { Sound } from "@/game/shapes";
import { LANGUAGES } from "@/components/call/language";
import { listenToPage } from "./listen";
import { NEW_NAME, type Spoken, type Turn, type Words } from "./story";

export const GAME = { width: 1920, height: 908 } as const;
const tapesSchema = z.array(z.object({ sampleRate: z.number(), startsAt: z.number(), clock: z.array(z.tuple([z.number(), z.number()])), pcm: z.base64() }));

export type Frame = { readonly file: string; readonly at: number };
export type Tape = Omit<z.infer<typeof tapesSchema>[number], "pcm"> & { readonly file: string };
export type Take = { readonly frames: readonly Frame[]; readonly tapes: readonly Tape[] };
export type Span = { readonly from: number; readonly to: number };
export type Said = Span & { readonly saidBy: number; readonly answeredAt: number };
type TakeOptions = {
  readonly browser: Browser;
  readonly site: string;
  readonly folder: string;
  readonly language: Spoken;
  readonly isPretend: boolean;
  readonly voiceOf: (words: Words) => Promise<Sound>;
};

const now = () => Date.now() / 1000;

export async function openTake({ browser, site, folder, language, isPretend, voiceOf }: TakeOptions) {
  mkdirSync(folder, { recursive: true });
  const page = await browser.newPage({ viewport: GAME });
  page.on("pageerror", (error) => console.log(`PAGE ERROR ${error.message}`));
  await page.addInitScript(listenToPage);
  let pretendHeard = "";
  if (isPretend) {
    await page.route("**/api/turn?*", (route) => route.continue({ headers: { ...route.request().headers(), "x-pretend-heard": encodeURIComponent(pretendHeard) } }));
  }
  await page.goto(site, { waitUntil: "networkidle" });

  const frames: Frame[] = [];
  const camera = await page.context().newCDPSession(page);
  camera.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = `${folder}/${String(frames.length).padStart(6, "0")}.jpg`;
    writeFileSync(file, Buffer.from(data, "base64"));
    frames.push({ file, at: metadata.timestamp ?? now() });
    void camera.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
  });
  await camera.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: GAME.width, maxHeight: GAME.height, everyNthFrame: 1 });

  const status = page.getByRole("status");
  const sureQuestion = page.getByRole("group", { name: /yes or a no/ });
  const answer = page.locator("main.call [aria-live=polite]");
  const lid = page.getByRole("button", { name: "Open the laptop" });
  const ended = page.getByRole("button", { name: "Play again" });
  const yourTurn = () => status.filter({ hasText: "Your turn" }).waitFor({ timeout: 60_000 });

  async function during(act: () => Promise<void>): Promise<Span> {
    const from = now();
    await act();
    return { from, to: now() };
  }

  const answered = (before: string, onAnswer: () => void) =>
    expect(async () => {
      const text = await answer.innerText({ timeout: 100 });
      expect(text !== "" && text !== before).toBe(true);
      onAnswer();
    }).toPass({ intervals: [50], timeout: 60_000 });

  async function settled(then: Turn["then"]) {
    if (then === "rings again") return page.getByText("calling again").waitFor({ timeout: 60_000 });
    if (then === "ended") return ended.waitFor({ timeout: 60_000 });
    await yourTurn();
    if (then === "sure") await sureQuestion.waitFor({ timeout: 2000 });
  }

  return {
    page,
    during,
    wake: () =>
      during(async () => {
        await page.getByRole("heading", { level: 1 }).click();
        await lid.waitFor();
        if (language === LANGUAGES[0]?.id) return;
        await page.getByRole("button", { name: "Settings" }).click();
        await page.getByRole("radio", { name: LANGUAGES.find(({ id }) => id === language)?.name }).check({ force: true });
        await page.getByRole("button", { name: "Done" }).click();
      }),
    rename: () =>
      during(async () => {
        await page.getByRole("button", { name: "Settings" }).click();
        const box = page.locator(`dialog input[name=${NEW_NAME.who}]`);
        await box.click({ clickCount: 3 });
        await page.waitForTimeout(700);
        await box.pressSequentially(NEW_NAME.name, { delay: 140 });
        await page.waitForTimeout(700);
        await page.getByRole("button", { name: "Done" }).click();
        await page.waitForTimeout(900);
      }),
    choose: async (level: string, lookMs = 900) => {
      await page.getByRole("button", { name: "Change problem" }).click();
      await page.waitForTimeout(lookMs);
      await page.getByRole("dialog").getByRole("button", { name: level }).click();
    },
    async type(text: string): Promise<Said> {
      const before = await answer.innerText();
      const from = now();
      let answeredAt = 0;
      const box = page.getByLabel("Or type it");
      await box.fill(text);
      await box.press("Enter");
      await answered(before, () => (answeredAt = now()));
      await page.waitForTimeout(3500);
      return { from, to: now(), saidBy: from, answeredAt };
    },
    pickUp: () =>
      during(async () => {
        await lid.click();
        await yourTurn();
      }),
    async say(turn: Turn): Promise<Said> {
      const { audio, mimeType } = await voiceOf(turn);
      pretendHeard = turn.pretend;
      const before = await answer.innerText();
      let saidBy = 0;
      let answeredAt = 0;
      const span = await during(async () => {
        await page.keyboard.down("Space");
        await page.waitForTimeout(200);
        await page.evaluate(`speakClip("data:${mimeType};base64,${audio}")`);
        await page.waitForTimeout(200);
        await page.keyboard.up("Space");
        saidBy = now();
        const answering = answered(before, () => (answeredAt = now())).catch(() => undefined);
        await status.filter({ hasText: "One moment" }).waitFor();
        await settled(turn.then).catch(async (cause: unknown) => {
          await page.screenshot({ path: `${folder}/stuck.png` });
          throw new Error(`After "${turn.text}" the game never got to "${turn.then}". See ${folder}/stuck.png`, { cause });
        });
        await answering;
      });
      const heard = await page.getByText(/^You: /).innerText({ timeout: 300 }).catch(() => "(not on screen)");
      console.log(`${language}: ${turn.text}\n  heard: ${heard}\n  ${(span.to - span.from).toFixed(1)} s`);
      return { ...span, saidBy, answeredAt };
    },
    hangUp: () =>
      during(async () => {
        await page.getByRole("button", { name: "Hang up" }).click();
        await page.getByRole("heading", { name: "Rewind" }).waitFor({ timeout: 20_000 });
        await page.waitForTimeout(2200);
      }),
    rewind: () =>
      during(async () => {
        const moments = page.getByRole("list", { name: "Rewind" }).getByRole("listitem");
        const isSecondCall = (await moments.allInnerTexts()).map((text) => text.includes("The phone rang again"));
        const moment = moments.nth(isSecondCall.indexOf(true) - 2).getByRole("button");
        await scrollTo(page, moment);
        await moment.hover();
        await page.waitForTimeout(1400);
        await moment.click();
        await answer.filter({ hasText: /\S/ }).waitFor();
        await page.waitForTimeout(1200);
      }),
    async stop(): Promise<Take> {
      await page.waitForTimeout(400);
      await camera.send("Page.stopScreencast");
      const tapes = tapesSchema.parse(await page.evaluate("takeTapes()"));
      await page.close();
      return {
        frames,
        tapes: tapes.map(({ pcm, ...tape }, index) => {
          const file = `${folder}/tape-${index}.pcm`;
          writeFileSync(file, Buffer.from(pcm, "base64"));
          return { ...tape, file };
        }),
      };
    },
  };
}

export async function scrollTo(page: Page, target: ReturnType<Page["locator"]>, block: "center" | "end" = "center") {
  await target.evaluate((element, to) => element.scrollIntoView({ behavior: "smooth", block: to }), block);
  await page.waitForTimeout(900);
}
