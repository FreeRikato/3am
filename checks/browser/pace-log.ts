import type { Page } from "@playwright/test";

type Entry = { readonly what: "voice" | "tap" | "moved" | "said" | "status"; readonly at: number; readonly until: number; readonly text: string };
export type Turn = { readonly answer: number; readonly longestGap: number; readonly entries: readonly Entry[] };

const LONGEST_TAP_SECONDS = 0.1;

export const watchPace = (page: Page): Promise<unknown> =>
  page.addInitScript((longestTap) => {
    const entries: Entry[] = [];
    let releasedAt = 0;
    const add = (what: Entry["what"], milliseconds = 0, text = "") => {
      const at = performance.now();
      entries.push({ what, at, until: at + milliseconds, text });
    };
    Object.assign(window, { paceEntries: entries, releasedAt: () => releasedAt });
    addEventListener("keyup", () => (releasedAt = performance.now()), true);
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      const seconds = duration ?? this.buffer?.duration ?? 0;
      add(seconds > longestTap ? "voice" : "tap", seconds * 1000);
      start.call(this, when, offset, duration);
    };
    new MutationObserver((changes) => {
      for (const { target } of changes) {
        const element = target instanceof Element ? target : target.parentElement;
        if (element?.parentElement?.closest(".mac")) {
          const travel = element.matches("[class^=mac-pointer]") && element instanceof HTMLElement ? parseFloat(element.style.transitionDuration) : 0;
          add("moved", travel);
        }
        if (element?.closest("[aria-live=polite]")) {
          const text = document.querySelector("[aria-live=polite]")?.textContent ?? "";
          if (text !== entries.findLast(({ what }) => what === "said")?.text) add("said", 0, text);
        }
        if (element?.closest("[role=status]")) add("status", 0, element.textContent ?? "");
      }
    }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["style", "class"] });
  }, LONGEST_TAP_SECONDS);

export async function lastTurn(page: Page): Promise<Turn> {
  const { entries, from, answer } = await page.evaluate(() => {
    const { paceEntries, releasedAt } = window as unknown as { paceEntries: Entry[]; releasedAt: () => number };
    const measured = performance.getEntriesByName("real answer").at(0);
    performance.clearMeasures();
    return { entries: paceEntries, from: releasedAt(), answer: measured?.duration ?? NaN };
  });
  const since = entries.filter(({ at }) => at >= from).map((entry) => ({ ...entry, at: entry.at - from, until: entry.until - from }));
  let quietFrom = 0;
  let longestGap = 0;
  for (const { what, at, until } of since) {
    if (what === "said" || what === "status" || at > answer) continue;
    longestGap = Math.max(longestGap, at - quietFrom);
    quietFrom = Math.max(quietFrom, until);
  }
  return { answer, longestGap: Math.max(longestGap, answer - quietFrom), entries: since };
}
