import type { Page } from "@playwright/test";
import { expect, test } from "./helpers";
import { lastTurn, watchPace } from "./pace-log";

const terminal = (page: Page) => page.locator(".mac pre");
const words = (page: Page) => page.getByRole("region", { name: "Selvam's screen, in words" });
const DROPS = ["100%", "100% → 82%", "100% → 82% → 67%", "100% → 82% → 67% → 55%"];

async function whenOnScreen(page: Page, isIt: string, act: "hold" | "hang up") {
  await page.evaluate(
    ([condition, what]) =>
      new Promise<void>((done) => {
        const isThere = new Function("terminal", "caption", "status", `return ${condition}`);
        const look = () => {
          const text = (selector: string) => document.querySelector(selector)?.textContent ?? "";
          if (!isThere(text(".mac pre"), document.querySelector("[aria-live=polite]")?.parentElement?.textContent ?? "", text("[role=status]"))) return setTimeout(look, 4);
          if (what === "hold") dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " " }));
          else [...document.querySelectorAll("button")].find((button) => button.textContent === "Hang up")?.click();
          Object.assign(window, { cutAt: performance.now() });
          done();
        };
        look();
      }),
    [isIt, act] as const,
  );
}

const afterTheCut = (page: Page) =>
  page.evaluate(() => {
    const { paceEntries, cutAt } = window as unknown as { paceEntries: { what: string; at: number }[]; cutAt: number };
    return paceEntries.filter(({ what, at }) => at > cutAt + 60 && ["voice", "tap", "moved"].includes(what)).map(({ what }) => what);
  });

const slowAnswer = (page: Page, milliseconds: number) =>
  page.route("**/api/turn?*", async (route) => {
    await new Promise((done) => setTimeout(done, milliseconds));
    await route.fallback();
  }, { times: 1 });

test.describe("engine", () => {
  test("each kind of job takes as long as a person would, with never a second of nothing, at real speed", async ({ player }) => {
    test.setTimeout(120_000);
    const { page } = player;
    await watchPace(page);
    await player.ring();
    await player.pickUp();
    const turns = [
      { words: "What does df do?", from: 500, to: 1500 },
      { words: "Divya, are any orders coming in?", from: 500, to: 1500 },
      { words: "How full is the disk?", from: 3000, to: 4000 },
      { words: "How full is the disk?", from: 1500, to: 2500 },
      { words: "What's taking up the space?", from: 3000, to: 4000 },
      { words: "Any errors?", from: 3000, to: 4000 },
      { words: "Show me the shop page", from: 3000, to: 4000 },
      { words: "Restart it", from: 4000, to: 5000 },
      { words: "Turn off debug logging", from: 4000, to: 5000 },
      { words: "Delete the old logs", from: 500, to: 1500 },
      { words: "Yes", from: 5000, to: 6000 },
    ];
    for (const { words: said, from, to } of turns) {
      await player.speak(said);
      const isLast = said === "Yes";
      if (isLast) await page.waitForFunction(() => performance.getEntriesByName("real answer").length > 0, null, { timeout: 15_000 });
      else await player.yourTurn();
      const { answer, longestGap } = await lastTurn(page);
      console.log(`pace: ${said} ${Math.round(answer)} ms, longest gap ${Math.round(longestGap)} ms`);
      expect.soft(answer, said).toBeGreaterThanOrEqual(from);
      expect.soft(answer, said).toBeLessThanOrEqual(to);
      expect.soft(longestGap, said).toBeLessThanOrEqual(1000);
    }
    await expect(page.getByRole("heading", { name: "Fixed for good" })).toBeVisible();
  });

  test("a full look goes in order: his voice, the pointer, the window, keys, Enter, output, then the answer", async ({ player }) => {
    const { page } = player;
    await watchPace(page);
    await player.ring();
    await player.pickUp();
    const steps: string[] = [];
    await page.exposeFunction("noteStep", (step: string) => void (steps.at(-1) === step || steps.push(step)));
    await page.evaluate(() => {
      const note = (step: string) => (window as unknown as { noteStep: (step: string) => void }).noteStep(step);
      new MutationObserver(() => {
        const text = document.querySelector(".mac pre")?.textContent;
        if (document.querySelector("[role=status]")?.textContent === "Selvam is speaking") return note("speaks");
        if (text?.includes("Use%")) return note("output");
        if (text?.endsWith("df -h /") === true) return note("whole command");
        if (text?.includes("$ d")) return note("typing");
        if (text) note("window");
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await player.speak("How full is the disk?");
    await player.yourTurn();
    expect(steps.slice(0, 5)).toEqual(["window", "typing", "whole command", "output", "speaks"]);
    const { entries } = await lastTurn(page);
    const first = (what: string) => entries.find((entry) => entry.what === what)?.at ?? Infinity;
    expect(first("voice")).toBeGreaterThan(300);
    expect(first("voice")).toBeLessThan(600);
    expect(first("moved")).toBeGreaterThan(first("voice"));
    expect(first("tap")).toBeGreaterThan(first("moved"));
  });

  test("every command in one order is shown, one after the other, inside 8 seconds", async ({ player }) => {
    const { page } = player;
    await watchPace(page);
    await player.ring();
    await player.pickUp();
    await player.speak("How full is the disk, then any errors, then what's taking up the space");
    await expect(words(page)).toContainText("He ran: df -h /");
    await expect(words(page)).toContainText("He ran: tail -n 4 /var/log/shop/app.log");
    await expect(words(page)).toContainText("He ran: du -sh /var/log/shop /srv");
    await player.yourTurn();
    const { answer, longestGap } = await lastTurn(page);
    expect(answer).toBeGreaterThan(4000);
    expect(answer).toBeLessThanOrEqual(8000);
    expect(longestGap).toBeLessThanOrEqual(1000);
    await expect(terminal(page)).toHaveText(/df -h \/[\s\S]*tail -n 4[\s\S]*du -sh/);
  });

  test("the disk drops in steps, and the terminal, the graph and his words agree", async ({ player }) => {
    const { page } = player;
    await player.ring();
    await player.pickUp();
    await player.speak("Show me the graph");
    await player.yourTurn();
    await player.speak("Delete the old logs");
    await player.yourTurn();
    await page.evaluate(() => {
      const seen: { terminal: string; graph: string }[] = [];
      Object.assign(window, { seen });
      new MutationObserver(() => {
        const terminal = /disk (.*%)/.exec(document.querySelector(".mac pre")?.textContent ?? "")?.[1] ?? "";
        const graph = document.querySelector("[data-window=Browser] .tabular-nums")?.textContent ?? "";
        if (terminal && seen.at(-1)?.terminal !== terminal) seen.push({ terminal, graph });
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await player.speak("Yes");
    await expect(page.getByRole("status")).toHaveText("Selvam is speaking");
    const seen = await page.evaluate(() => (window as unknown as { seen: { terminal: string; graph: string }[] }).seen);
    expect(seen.map((one) => one.terminal)).toEqual(DROPS);
    expect(seen.map((one) => one.graph)).toEqual(["100%", "82%", "67%", "55%"]);
    await expect(words(page)).toContainText("55%");
    await expect(page.locator("[aria-live=polite]")).toContainText("55 percent");
  });

  const WAITING = "status === 'One moment' && /minute|wait|second|see/.test(caption)";
  const SPEAKING = "status === 'Selvam is speaking'";
  const moments = [
    { name: "the waiting line", onDelete: WAITING, onLook: WAITING },
    { name: "the first key", onDelete: "terminal.includes('$ sudo')", onLook: "terminal.endsWith('$ d')" },
    { name: "Enter", onDelete: "terminal.endsWith('-delete')", onLook: "terminal.endsWith('df -h /')" },
    { name: "the output", onDelete: "terminal.includes('82%')", onLook: "terminal.includes('Use%')" },
    { name: "his answer", onDelete: SPEAKING, onLook: SPEAKING },
  ];
  for (const { name, onDelete, onLook } of moments) {
    test(`hanging up at ${name} cuts everything, and what ran has run`, async ({ player }) => {
      const { page } = player;
      await watchPace(page);
      await player.ring();
      await page.getByText("English", { exact: true }).click();
      await player.pickUp();
      await player.speak("Delete the old logs");
      await player.yourTurn();
      await player.speak("Yes");
      await whenOnScreen(page, onDelete, "hang up");
      await expect(terminal(page)).toContainText("disk 100% → 82% → 67% → 55%");
      await expect(terminal(page)).toContainText("G freed");
      await expect(page.getByText("calling again")).toBeVisible({ timeout: 15_000 });
      expect(await afterTheCut(page)).not.toContain("tap");
    });

    test(`holding to talk at ${name} cuts everything, and the screen jumps to its end`, async ({ player }) => {
      const { page } = player;
      await watchPace(page);
      await player.ring();
      await page.getByText("English", { exact: true }).click();
      await player.pickUp();
      await player.speak("How full is the disk?");
      await whenOnScreen(page, onLook, "hold");
      await expect(page.getByRole("status")).toHaveText("Listening");
      const now = await terminal(page).textContent();
      expect(now).toContain("Use%");
      await page.waitForTimeout(1200);
      expect(await afterTheCut(page)).toEqual([]);
      expect(await terminal(page).textContent()).toBe(now);
      await page.evaluate(() => dispatchEvent(new KeyboardEvent("keyup", { code: "Space", key: " " })));
      await player.yourTurn();
      await expect(page.getByText("The line broke up")).toHaveCount(0);
    });
  }

  for (const seconds of [3, 8]) {
    test(`a ${seconds} second answer is never silent and still, and he adds little of his own`, async ({ player }) => {
      const { page } = player;
      await watchPace(page);
      await player.ring();
      await player.pickUp();
      await slowAnswer(page, seconds * 1000);
      await player.speak("How full is the disk?");
      await player.yourTurn();
      const { answer, longestGap } = await lastTurn(page);
      console.log(`pace: ${seconds} s answer ${Math.round(answer)} ms, longest gap ${Math.round(longestGap)} ms`);
      expect(answer).toBeLessThanOrEqual(seconds * 1000 + 2000);
      expect(longestGap).toBeLessThanOrEqual(1000);
    });

    test(`cutting in before a ${seconds} second answer drops that order, and the next one works`, async ({ player }) => {
      const { page } = player;
      await player.ring();
      await player.pickUp();
      await slowAnswer(page, seconds * 1000);
      await player.speak("Any errors?");
      await page.waitForTimeout(900);
      await player.speak("How full is the disk?");
      await player.yourTurn();
      await expect(page.locator("[aria-live=polite]")).toContainText("The disk is full. 100 percent.");
      await expect(terminal(page)).not.toContainText("tail");
    });
  }

  test("in a background tab he keeps to time, and no pile of key sounds plays at once", async ({ player }) => {
    const { page } = player;
    await watchPace(page);
    await player.ring();
    await player.pickUp();
    await page.evaluate(() => {
      const { setTimeout: real } = window;
      const slow = (act: TimerHandler, milliseconds = 0, ...rest: unknown[]) => {
        const due = performance.now() + milliseconds;
        return real(act, Math.ceil(due / 1000) * 1000 - performance.now(), ...rest);
      };
      Object.assign(window, { setTimeout: slow });
    });
    await player.speak("How full is the disk?");
    await player.yourTurn();
    const { answer, entries } = await lastTurn(page);
    expect(answer).toBeLessThanOrEqual(6000);
    const taps = entries.filter(({ what }) => what === "tap").map(({ at }) => at);
    for (const [index, at] of taps.entries()) expect(at - (taps[index - 2] ?? -Infinity)).toBeGreaterThan(40);
    await expect(terminal(page)).toContainText("100%");
  });

  test("with reduced motion the command appears whole and no pointer shows, but he still takes a moment", async ({ player }) => {
    const { page } = player;
    await watchPace(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await player.ring();
    await player.pickUp();
    await expect(page.locator(".mac-pointer-x")).toBeHidden();
    await page.evaluate(() => {
      const seen = new Set<string>();
      Object.assign(window, { seen });
      new MutationObserver(() => seen.add(/\$ ([^$]*)$/.exec(document.querySelector(".mac pre")?.textContent ?? "")?.[1] ?? "")).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await player.speak("How full is the disk?");
    await player.yourTurn();
    const seen = await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
    expect(seen.filter((text) => text !== "" && text.length < "df -h /".length)).toEqual([]);
    const { answer } = await lastTurn(page);
    expect(answer).toBeGreaterThan(1500);
    expect(answer).toBeLessThanOrEqual(4000);
  });

  test("a screen reader hears each answer once, and never a half typed command", async ({ player }) => {
    const { page } = player;
    await watchPace(page);
    await player.ring();
    await player.pickUp();
    await page.evaluate(() => {
      const read = new Set<string>();
      Object.assign(window, { read });
      new MutationObserver(() => read.add(document.querySelector("section.sr-only pre")?.textContent ?? "")).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await player.speak("How full is the disk?");
    await player.yourTurn();
    const { entries } = await lastTurn(page);
    expect(entries.filter(({ what, text }) => what === "said" && text !== "").map(({ text }) => text)).toEqual([expect.stringContaining("The disk is full. 100 percent.")]);
    const read = await page.evaluate(() => [...(window as unknown as { read: Set<string> }).read].filter(Boolean));
    expect(read).toEqual([expect.stringMatching(/^He ran: df -h \/\n[\s\S]*100%/)]);
    await expect(page.locator(".mac").locator("xpath=..")).toHaveAttribute("aria-hidden", "true");
  });

  test("Divya's line in a long wait is said once, and only while nobody can order", async ({ player }) => {
    test.setTimeout(150_000);
    const { page } = player;
    let said: string[] = [];
    for (let call = 0; call < 8 && said.length === 0; call += 1) {
      await player.ring();
      await player.pickUp();
      await player.speak("Delete the old logs");
      await player.yourTurn();
      await page.evaluate(() => {
        const moments: string[] = [];
        Object.assign(window, { moments });
        let isThere = false;
        new MutationObserver(() => {
          const isNow = document.body.textContent?.includes("Still nothing on my side.") === true;
          if (isNow && !isThere) moments.push(`${document.querySelector("header")?.textContent} ${document.querySelector(".mac pre")?.textContent}`);
          isThere = isNow;
        }).observe(document, { subtree: true, childList: true, characterData: true });
      });
      await player.speak("Yes");
      await expect(page.getByText("calling again")).toBeVisible({ timeout: 20_000 });
      said = await page.evaluate(() => (window as unknown as { moments: string[] }).moments);
    }
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("No orders for");
    expect(said[0]).not.toContain("82%");
  });

  test("the quiet timer starts when he finishes, not before", async ({ player }) => {
    const { page } = player;
    await player.ring();
    await player.pickUp();
    await player.speak("How full is the disk?");
    await player.yourTurn();
    const from = Date.now();
    await page.waitForRequest((request) => request.postData()?.includes('"nudge"') ?? false, { timeout: 15_000 });
    expect(Date.now() - from).toBeGreaterThan(9500);
  });

  test("a yes typed before his question is out never deletes anything", async ({ player }) => {
    const { page } = player;
    await player.ring();
    await player.pickUp();
    const box = page.getByLabel("Or type it");
    const answered = page.waitForResponse("**/api/turn");
    await box.fill("Delete the old logs");
    await box.press("Enter");
    await box.fill("Yes");
    await (await answered).finished();
    await page.waitForTimeout(100);
    await box.press("Enter");
    await expect(page.getByText("Say yes or no.")).toBeVisible();
    await expect(box).toHaveValue("Yes");
    await page.waitForTimeout(500);
    await expect(page.getByText("No orders for")).toBeVisible();
    await box.press("Enter");
    await expect(page.getByText("calling again")).toBeVisible({ timeout: 20_000 });
  });
});
