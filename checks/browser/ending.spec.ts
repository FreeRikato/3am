import { expect, SIZES, test } from "./helpers";

test.describe("engine", () => {
  for (const [name, viewport] of Object.entries(SIZES)) {
    test.describe(name, () => {
      test.use({ viewport });

      test(`a loss, its report, then Rewind to a win, on a ${name}`, async ({ player }) => {
        test.setTimeout(90_000);
        const { page } = player;
        const row = (label: string) => page.getByRole("term").filter({ hasText: label }).locator("xpath=following-sibling::dd");
        const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await player.ring();
        await player.pickUp();
        await player.speak("How full is the disk?");
        await player.yourTurn();
        await player.speak("Delete the old logs");
        await player.yourTurn();
        await page.getByRole("button", { name: "Hang up" }).click();

        await expect(page.getByRole("heading", { name: "Nobody can order" })).toBeFocused();
        await expect(row("Fixed in")).toHaveText("Not fixed");
        await expect(row("What broke")).toContainText("Debug logging was left on");
        await expect(row("What you did well")).toHaveText("You looked before you touched anything.");
        await expect(row("What you missed")).toHaveText("You hung up while nobody could order.");
        await expect(row("Next time")).toHaveText("Stay on the call until orders come in again.");
        await expect(row("Look before touching")).toHaveText("Yes");
        await expect(row("Ask what changed")).toHaveText("Not this time");
        await expect(row("Fix safely")).toHaveText("No chance yet");
        await expect(row("Explain clearly")).toHaveText("No chance yet");
        const moments = page.getByRole("list", { name: "Rewind" }).getByRole("listitem");
        await expect(moments).toHaveCount(3);
        await expect(moments.nth(1)).toContainText("Delete the old logs");
        await expect(page.getByRole("button", { name: /You hung up.*This hurt most/ })).toBeVisible();
        await expect(page.getByText("This hurt most")).toHaveCount(1);
        await expect(page.getByText("just for you")).toHaveCount(0);
        expect(await fits()).toBe(true);
        expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
        await page.screenshot({ path: `.verify/screens/${name}-18-lost-report.png`, fullPage: true });

        await page.keyboard.press("Tab");
        await expect(page.getByRole("button", { name: "Play again" })).toBeFocused();
        const isTonight = await page.getByRole("list", { name: "Tonight’s crash" }).count();
        for (let presses = isTonight ? 0 : -1; presses < 3; presses += 1) await page.keyboard.press("Tab");
        await expect(page.getByRole("button", { name: /You hung up/ })).toBeFocused();
        await page.keyboard.press("Enter");
        await player.yourTurn();
        await expect(page.getByRole("button", { name: "Hold to talk" })).toBeFocused();
        await expect(page.getByText("Say yes or no.")).toBeVisible();
        await expect(page.getByText("Only the last 4 hours of logs will stay.")).toBeVisible();
        await expect(page.getByRole("region", { name: "Selvam's screen, in words" })).toContainText("100%");
        await player.shoot(`${name}-19-rewound`);

        await player.speak("No, wait");
        await player.yourTurn();
        await player.speak("What's writing so much?");
        await player.yourTurn();
        await player.speak("Turn it off, then clear the logs");
        await player.yourTurn();
        await player.speak("Yes");
        await expect(page.getByRole("heading", { name: "Fixed for good" })).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText("3 of 3 stars")).toBeAttached();
        await expect(row("Fixed in")).toHaveText("12 minutes");
        await expect(row("What you did well")).toHaveText("You found the cause before you changed anything.");
        await expect(page.getByText("just for you")).toBeVisible();
        await expect(page.getByText("This hurt most")).toHaveCount(0);
        expect(await fits()).toBe(true);
        await page.screenshot({ path: `.verify/screens/${name}-20-rewound-win.png`, fullPage: true });
      });

      test(`after the disk fills up again, Rewind goes back to the first call, on a ${name}`, async ({ player }) => {
        test.setTimeout(90_000);
        const { page } = player;
        const type = async (words: string) => {
          await page.getByLabel("Or type it").fill(words);
          await page.getByLabel("Or type it").press("Enter");
        };
        await player.ring();
        await player.pickUp();
        await type("Delete the old logs");
        await expect(page.getByText("Say yes or no.")).toBeVisible();
        await player.yourTurn();
        await type("Yes");
        await expect(page.getByText("calling again")).toBeVisible({ timeout: 15_000 });
        await player.pickUp();
        for (let turn = 0; turn < 12; turn += 1) {
          await type("Any errors?");
          await expect(page.getByText("You: Any errors?")).toBeVisible();
          await player.yourTurn();
        }
        await type("Any errors?");
        const worst = page.getByRole("button", { name: /Yes.*This hurt most/ });
        await expect(worst).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText("The phone rang again")).toHaveCount(1);
        await page.screenshot({ path: `.verify/screens/${name}-21-disk-full-report.png`, fullPage: true });
        await worst.click();
        await player.yourTurn();
        await expect(page.locator("header")).toContainText("No orders for 22 minutes");
        await type("No, turn off debug logging");
        await expect(page.getByText("You: No, turn off debug logging")).toBeVisible();
        await player.yourTurn();
        await page.getByRole("button", { name: "Hang up" }).click();
        await expect(page.getByRole("heading", { name: "Nobody can order" })).toBeVisible();
        await expect(page.getByText("just for you")).toBeVisible();
      });
    });
  }

  test("playing again while a Rewind is still loading never brings the old call back", async ({ player }) => {
    const { page } = player;
    await player.ring();
    await player.pickUp();
    await page.getByRole("button", { name: "Hang up" }).click();
    let letGo = () => {};
    const held = new Promise<void>((done) => (letGo = done));
    await page.route("**/api/turn", async (route) => {
      await held;
      await route.continue().catch(() => {});
    }, { times: 1 });
    await page.getByRole("button", { name: /You hung up/ }).click();
    await expect(page.getByRole("status")).toHaveText("Going back");
    await page.getByRole("button", { name: "Play again" }).click();
    letGo();
    await page.waitForTimeout(1000);
    await expect(page.getByRole("button", { name: "Open the laptop" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
  });

  test("a moment that is gone says so, and Play again still works", async ({ player }) => {
    const { page } = player;
    await player.ring();
    await player.pickUp();
    await page.getByRole("button", { name: "Hang up" }).click();
    const message = "That moment is gone. You can still play again.";
    await page.route("**/api/turn", async (route) => {
      const event = { version: 3, callId: "gone", turn: 0, type: "error", problem: "no_save", message };
      await route.fulfill({ body: `${JSON.stringify(event)}\n`, contentType: "application/x-ndjson" });
    }, { times: 1 });
    await page.getByRole("button", { name: /You hung up/ }).click();
    await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
    await page.getByRole("button", { name: "Play again" }).click();
    await expect(page.getByRole("button", { name: "Open the laptop" })).toBeVisible();
  });
});
