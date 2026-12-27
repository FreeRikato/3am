import type { Page } from "@playwright/test";
import { SAMPLE_RATE, writeWav } from "../../src/game/voice/wav";
import { expect, SCREENSHOTS, test } from "./helpers";
import { longestLines } from "./longest-lines";

const WINDOWS = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
] as const;

const watchLayout = (page: Page) =>
  page.addInitScript(() => {
    const first = new Map<string, DOMRect>();
    const problems = new Set<string>();
    Object.assign(window, { layoutProblems: problems });
    const parts = {
      laptop: ".laptop",
      drawing: "main > canvas",
      phone: "aside",
      header: "main > header",
      captions: "[data-slot=captions]",
      footer: "main > footer",
      talk: "main > footer button.touch-none",
      status: "[role=status]",
      form: "main > footer form",
      speaker: "[data-slot=speaker]",
    };
    const apart = [["laptop", "captions"], ["phone", "captions"], ["captions", "footer"], ["header", "laptop"], ["laptop", "phone"]] as const;
    const look = () => {
      if (!document.querySelector(".laptop")) return first.clear();
      const words = (document.querySelector("[data-slot=captions]")?.textContent ?? "").slice(0, 60);
      const now = new Map<string, DOMRect>();
      for (const [name, selector] of Object.entries(parts)) {
        const box = document.querySelector(selector)?.getBoundingClientRect();
        if (!box || box.width === 0) continue;
        now.set(name, box);
        const before = first.get(name) ?? box;
        first.set(name, before);
        const sides = name === "speaker" ? (["y", "height"] as const) : name === "status" ? (["x", "y"] as const) : (["x", "y", "width", "height"] as const);
        for (const side of sides) if (Math.abs(before[side] - box[side]) > 1) problems.add(`${name} ${side} went from ${Math.round(before[side])} to ${Math.round(box[side])}: ${words}`);
      }
      for (const [one, other] of apart) {
        const [a, b] = [now.get(one), now.get(other)];
        if (a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) problems.add(`${one} covers ${other}: ${words}`);
      }
      const sure = document.querySelector("[role=group]")?.getBoundingClientRect();
      const said = document.querySelector("[data-slot=words]")?.getBoundingClientRect();
      if (sure && said && sure.left < said.right - 1 && said.left < sure.right - 1 && sure.top < said.bottom - 1 && said.top < sure.bottom - 1) problems.add(`Sure? covers the caption: ${words}`);
      for (const slot of document.querySelectorAll("[data-slot=captions], [data-slot=words], [role=group], [data-slot=notice]")) {
        if (slot.scrollHeight > slot.clientHeight + 1 || slot.scrollWidth > slot.clientWidth + 1) problems.add(`text does not fit its ${slot.getAttribute("data-slot") ?? "Sure? box"}, ${slot.scrollHeight} in ${slot.clientHeight}: ${words}`);
      }
      const area = document.querySelector("[data-slot=captions]")?.getBoundingClientRect();
      if (area && sure && (sure.bottom > area.bottom + 1 || sure.top < area.top - 1)) problems.add(`Sure? leaves the caption area: ${words}`);
      for (const text of document.querySelectorAll("[data-slot=captions] p, [data-slot=notice]")) {
        if (parseFloat(getComputedStyle(text).fontSize) < 16) problems.add(`text under 16 px: ${words}`);
      }
      if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight + 1) problems.add(`the page scrolls: ${words}`);
    };
    let isDue = false;
    new MutationObserver(() => {
      if (isDue) return;
      isDue = true;
      requestAnimationFrame(() => {
        isDue = false;
        look();
      });
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });

const problemsOn = (page: Page) => page.evaluate(() => [...(window as unknown as { layoutProblems: Set<string> }).layoutProblems]);

test.describe("engine", () => {
  for (const viewport of WINDOWS) {
    const name = `${viewport.width}x${viewport.height}`;
    test.describe(name, () => {
      test.use({ viewport });

      for (const language of ["தமிழ்", "हिन्दी", "English"]) {
        test(`nothing but the words moves in a whole call in ${language}, at ${name}`, async ({ player }) => {
          test.setTimeout(150_000);
          const { page } = player;
          const shoot = (what: string) => (language === "தமிழ்" ? player.shoot(`${name}-${what}`) : Promise.resolve());
          await watchLayout(page);
          await player.ring();
          await page.getByText(language, { exact: true }).click();
          await player.pickUp();
          await shoot("40-picked-up");
          await player.speak("How full is the disk?");
          await shoot("41-waiting-line");
          await player.yourTurn();
          await shoot("42-short-line");
          await player.speak("What do customers see?");
          await player.yourTurn();
          await player.speak("Yes");
          await expect(page.getByRole("status")).toHaveText("A customer is speaking");
          await shoot("43-voice-note");
          await player.yourTurn();
          const message = "The money set aside for Sarvam is used up. You can still type simple English orders.";
          await page.route("**/api/turn?*", async (route) => {
            const event = { version: 3, callId: "problem", turn: 0, type: "error", problem: "cap", message };
            await route.fulfill({ body: `${JSON.stringify(event)}\n`, contentType: "application/x-ndjson" });
          }, { times: 1 });
          await player.speak("Any errors?");
          await expect(page.getByText(message)).toBeVisible();
          await expect(page.getByRole("button", { name: "Carry on without Sarvam" })).toBeVisible();
          await shoot("44-problem");
          await player.speak("What's writing so much?");
          await player.yourTurn();
          await shoot("45-two-speakers");
          await player.speak("Show me the graph, then restart, then delete the old logs");
          await player.yourTurn();
          await expect(page.getByText("Say yes or no.")).toBeVisible();
          await shoot("46-sure");
          await player.speak("Yes");
          await expect(page.getByText("calling again")).toBeVisible({ timeout: 25_000 });
          await player.pickUp();
          await shoot("47-second-call");
          await player.speak("Delete the old logs, then restart");
          await player.yourTurn();
          await shoot("48-sure-with-more");
          expect(await problemsOn(page)).toEqual([]);
        });
      }

      test(`the longest real lines all fit, with and without Sure?, at ${name}`, async ({ player }) => {
        test.setTimeout(120_000);
        const { page } = player;
        const lines = await longestLines();
        await watchLayout(page);
        await player.ring();
        await player.pickUp();
        const box = page.getByLabel("Or type it");
        for (const order of ["Any errors?", "Delete the old logs, then restart"]) {
          if (order !== "Any errors?") {
            await box.fill(order);
            await box.press("Enter");
            await expect(page.getByText("Say yes or no.")).toBeVisible();
            await player.yourTurn();
          }
          const asked = lines.toSorted((one, other) => one.text.length - other.text.length).filter(({ text }) => (order !== "Any errors?") === text.includes("Sure"));
          expect(asked.length).toBeGreaterThan(5);
          await page.route("**/api/turn", async (route) => {
            const ids = { version: 3, callId: "lines", turn: 1 };
            const sound = { audio: Buffer.from(writeWav(new Float32Array(SAMPLE_RATE / 20))).toString("base64"), mimeType: "audio/wav" };
            const events = asked.flatMap((line) => [{ ...ids, type: "line", ...line }, { ...ids, type: "voice", ...sound }]);
            const message = "There is no Sarvam key on this machine, so nobody can hear you or speak. You can still type simple English orders.";
            await route.fulfill({ body: [...events, { ...ids, type: "error", problem: "no_key", message }].map((event) => `${JSON.stringify(event)}\n`).join(""), contentType: "application/x-ndjson" });
          }, { times: 1 });
          await box.fill("Say all of it");
          await box.press("Enter");
          await expect(page.getByRole("status")).toContainText("speaking");
          await player.yourTurn();
          await page.screenshot({ path: `${SCREENSHOTS}/${name}-49-longest${order === "Any errors?" ? "" : "-sure"}.png` });
        }
        expect(await problemsOn(page)).toEqual([]);
      });
    });
  }
});
