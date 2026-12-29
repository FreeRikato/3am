import type { Page } from "@playwright/test";
import { expect, SIZES, test } from "./helpers";

const LEVELS = [
  { id: "level-2", choice: "Loads forever", calling: "The shop’s app never stops loading.", counter: /App stuck for 2\d minutes/, tempting: "Restart the app", again: "The app is getting slow again.", lost: "The app is still stuck" },
  { id: "level-3", choice: "Charged twice", calling: "Customers are being charged twice.", counter: "Charged twice 38 people", tempting: "Refund the people who complained", again: "More people are complaining.", lost: "Still charging people twice" },
] as const;

async function followHints(page: Page, yourTurn: () => Promise<void>, shoot: (name: string) => Promise<void>) {
  const won = page.getByRole("heading", { name: "Fixed for good" });
  for (let turn = 1; turn <= 9; turn += 1) {
    const question = page.getByRole("group", { name: "Selvam needs a yes or a no" });
    if (await question.isVisible()) {
      await shoot(`${turn}-sure`);
      await question.getByRole("button", { name: "Yes" }).click();
    } else {
      const hint = page.locator("[data-slot=hint]");
      await expect(hint).toBeVisible();
      await expect(hint).toHaveCSS("opacity", "1");
      await shoot(`${turn}-hint`);
      const words = (await hint.locator("b").innerText()).replace(/[“”]/g, "");
      await page.getByLabel("Or type it").fill(words);
      await page.getByLabel("Or type it").press("Enter");
    }
    await expect(page.getByRole("status").or(won).first()).not.toHaveText("Your turn");
    await expect(won.or(page.getByRole("status").filter({ hasText: "Your turn" }))).toBeVisible({ timeout: 20_000 });
    if (await won.isVisible()) return;
    await yourTurn();
  }
  throw new Error("The hints did not win");
}

test.describe("engine", () => {
  for (const { id, choice, calling, counter, tempting, again, lost } of LEVELS) {
    for (const [name, viewport] of Object.entries(SIZES)) {
      test.describe(name, () => {
        test.use({ viewport });

        test(`${id} is won by saying only what the hints say, on a ${name}`, async ({ player }) => {
          test.setTimeout(90_000);
          const { page } = player;
          await player.ring();
          await page.getByText(choice, { exact: true }).click();
          await expect(page.getByRole("radio", { name: choice })).toBeChecked();
          await expect(page.getByText(calling)).toBeAttached();
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
          await player.shoot(`${name}-${id}-0-ringing`);
          await player.pickUp();
          await expect(page.locator("header")).toContainText(counter);
          await followHints(page, player.yourTurn, (what) => player.shoot(`${name}-${id}-${what}`));
          await expect(page.getByText("3 of 3 stars")).toBeAttached();
          await expect(page.getByRole("list", { name: "Rewind" }).getByRole("listitem").first()).toBeVisible();
          await page.screenshot({ path: `.verify/screens/${name}-${id}-won.png`, fullPage: true });
          await page.getByRole("button", { name: "Play again" }).click();
          await expect(page.getByText(calling)).toBeAttached();
        });
      });
    }

    test(`in ${id} the tempting fix makes the phone ring again, and hanging up at once loses`, async ({ player }) => {
      test.setTimeout(60_000);
      const { page } = player;
      await player.ring();
      await page.getByText(choice, { exact: true }).click();
      await player.pickUp();
      await page.getByLabel("Or type it").fill(tempting);
      await page.getByLabel("Or type it").press("Enter");
      await expect(page.getByText("calling again")).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText(again)).toBeVisible();
      await expect(page.getByRole("radio", { name: choice })).toHaveCount(0);
      await player.pickUp();
      await player.shoot(`laptop-${id}-second-call`);
      await page.getByRole("button", { name: "Hang up" }).click();
      const first = page.getByRole("list", { name: "Rewind" }).getByRole("button").first();
      await first.click();
      await player.yourTurn();
      await page.getByRole("button", { name: "Hang up" }).click();
      await expect(page.getByRole("heading", { name: lost })).toBeVisible();
    });
  }
});
