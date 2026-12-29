import type { Page } from "@playwright/test";
import { expect, SIZES, test } from "./helpers";

const problems = (page: Page) => page.getByRole("button", { name: "Change problem" });
const surprise = (page: Page) => page.getByRole("button", { name: "Surprise me" });

async function followHints(page: Page, yourTurn: () => Promise<void>) {
  const won = page.getByRole("heading", { name: "Fixed for good" });
  for (let turn = 1; turn <= 9; turn += 1) {
    const question = page.getByRole("group", { name: "Selvam needs a yes or a no" });
    if (await question.isVisible()) await question.getByRole("button", { name: "Yes" }).click();
    else {
      const words = (await page.locator("[data-slot=hint] b").innerText()).replace(/[“”]/g, "");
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
  for (const [name, viewport] of Object.entries(SIZES)) {
    test.describe(name, () => {
      test.use({ viewport });

      test(`a surprise level is made while the phone rings and won by its hints, on a ${name}`, async ({ player }) => {
        test.setTimeout(90_000);
        const { page } = player;
        await player.ring();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await player.shoot(`${name}-made-0-ringing`);
        await player.pickProblem("Surprise me");
        await expect(page.getByText("Your level is ready.")).toBeVisible();
        await page.getByRole("button", { name: "Settings" }).click();
        await expect(page.getByRole("radio", { name: "தமிழ்" })).toBeDisabled();
        await page.getByRole("button", { name: "Done" }).click();
        await expect(page.getByText("The shop’s app is broken.")).toBeAttached();
        await player.shoot(`${name}-made-1-ready`);
        await player.pickUp();
        await expect(page.locator("header")).toContainText(/App broken for/);
        await player.shoot(`${name}-made-2-call`);
        await followHints(page, player.yourTurn);
        await expect(page.getByText("3 of 3 stars")).toBeAttached();
        await expect(page.getByRole("list", { name: "Rewind" }).getByRole("listitem").first()).toBeVisible();
        await expect(page.getByRole("link", { name: "Share my score" })).toHaveCount(0);
        await expect(page.getByRole("heading", { name: /leaderboard|board/i })).toHaveCount(0);
        await player.shoot(`${name}-made-3-won`);
        await page.getByRole("button", { name: "Play again" }).click();
        await player.pickUp();
        await expect(page.locator("header")).toContainText(/App broken for/);
      });
    });
  }

  test("the tempting fix in a made level makes the phone ring again", async ({ player }) => {
    test.setTimeout(60_000);
    const { page } = player;
    await player.ring();
    await player.pickProblem("Surprise me");
    await expect(page.getByText("Your level is ready.")).toBeVisible();
    await player.pickUp();
    await page.getByLabel("Or type it").fill("Restart the app");
    await page.getByLabel("Or type it").press("Enter");
    await expect(page.getByText("calling again")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("It is breaking again.")).toBeVisible();
    await expect(problems(page)).toHaveCount(0);
    await player.pickUp();
    await player.shoot("laptop-made-second-call");
  });

  test("while a level is being made the laptop waits, and picking another level lets go of it", async ({ player }) => {
    const { page } = player;
    await page.route("**/api/made", () => undefined);
    await player.ring();
    await player.pickProblem("Surprise me");
    await expect(page.getByText("Making a new level.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Open the laptop" })).toHaveAttribute("aria-disabled", "true");
    await player.pickProblem("Loads forever");
    await expect(page.getByText("Making a new level.")).toHaveCount(0);
    await player.pickUp();
    await expect(page.locator("header")).toContainText(/App stuck for/);
  });

  test("when nothing can be made, the player gets one of ours and is told so", async ({ player }) => {
    const { page } = player;
    await page.route("**/api/made", (route) => route.fulfill({ json: { levelId: "level-3", madeId: null, note: "We could not make a level this time, so this is one of ours." } }));
    await player.ring();
    await player.pickProblem("Surprise me");
    await expect(page.getByText("this is one of ours")).toBeVisible();
    await expect(problems(page)).toContainText("Charged twice");
    await player.shoot("laptop-made-one-of-ours");
    await player.pickUp();
    await expect(page.locator("header")).toContainText(/Charged twice/);
  });

  for (const [name, viewport] of Object.entries(SIZES)) {
    test.describe(name, () => {
      test.use({ viewport });

      test(`a pasted outage becomes a level, on a ${name}`, async ({ player }) => {
        const { page } = player;
        const sent: unknown[] = [];
        page.on("request", (request) => request.url().endsWith("/api/made") && sent.push(request.postDataJSON()));
        await player.ring();
        await player.pickProblem("Bring your own outage");
        const box = page.getByLabel("What broke, and what fixed it?");
        await expect(box).toBeFocused();
        await expect(page.getByText("Don’t paste passwords")).toBeVisible();
        await player.shoot(`${name}-made-own-outage`);
        await box.fill("Our certificate ran out, and every payment failed until we renewed it.");
        await page.getByRole("button", { name: "Make my level" }).click();
        await expect(page.getByText("Your level is ready.")).toBeVisible();
        expect(sent).toEqual([{ language: "tamil", outage: "Our certificate ran out, and every payment failed until we renewed it." }]);
        await player.shoot(`${name}-made-own-ready`);
        await player.pickUp();
        await expect(page.locator("header")).toContainText(/App broken for/);
      });
    });
  }

  test("in a language the made levels do not speak, they are off and say why", async ({ player }) => {
    const { page } = player;
    await player.ring();
    await problems(page).click();
    await expect(surprise(page)).toBeEnabled();
    await page.getByRole("button", { name: "Close" }).click();
    await player.speakIn("తెలుగు");
    await problems(page).click();
    await expect(surprise(page)).toBeDisabled();
    await expect(page.getByText("New problems can be made in Tamil, Hindi and English for now.")).toBeVisible();
  });
});
