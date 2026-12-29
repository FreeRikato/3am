import { expect, SIZES, test } from "./helpers";

test.describe("engine", () => {
  for (const [name, viewport] of Object.entries(SIZES)) {
    test.describe(name, () => {
      test.use({ viewport, permissions: ["clipboard-read", "clipboard-write"] });

      test(`a win goes on the board, and its link challenges a friend, on a ${name}`, async ({ player, browser }) => {
        test.setTimeout(90_000);
        const { page } = player;
        await player.ring();
        await player.pickUp();
        await player.speak("Turn off debug logging, then clear the logs");
        await player.yourTurn();
        await player.speak("Yes");
        await expect(page.getByRole("heading", { name: "Fixed for good" })).toBeVisible({ timeout: 15_000 });
        const points = (await page.locator(".score").getByText(/points$/).innerText()).replace(" points", "");
        const nickname = `அஷா ${name === "laptop" ? 1 : 2}`;
        await page.getByLabel("Add your score with a nickname").fill(nickname);
        await page.screenshot({ path: `.verify/screens/${name}-30-nickname.png`, fullPage: true });
        await page.keyboard.press("Enter");
        const isTonight = (await page.getByRole("list", { name: "Tonight’s crash" }).count()) > 0;
        await expect(page.getByRole("button", { name: "Play tonight’s crash" })).toHaveCount(isTonight ? 0 : 1);
        for (const board of isTonight ? ["Best ever", "Tonight’s crash"] : ["Best ever"]) {
          await expect(page.getByRole("list", { name: board }).getByRole("listitem").filter({ hasText: nickname })).toContainText(`You${points}`);
        }
        await expect(page.getByText("Your streak: 1 night.")).toHaveCount(isTonight ? 1 : 0);
        await expect(page.getByRole("button", { name: "Copy a challenge link" })).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(page.getByText("Copied. Send it to a friend.")).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.screenshot({ path: `.verify/screens/${name}-31-board.png`, fullPage: true });

        const link = await page.evaluate(() => navigator.clipboard.readText());
        const friend = await (await browser.newContext({ viewport })).newPage();
        await friend.goto(link);
        const line = friend.getByText(`${nickname} scored ${points}. Your phone is ringing.`);
        await expect(line).toBeVisible();
        await friend.screenshot({ path: `.verify/screens/${name}-32-challenge-asleep.png` });
        await friend.getByRole("heading", { name: "2:46 AM" }).click();
        await expect(friend.getByRole("button", { name: "Open the laptop" })).toBeVisible();
        await expect(line).toBeVisible();
        await friend.waitForTimeout(800);
        await friend.screenshot({ path: `.verify/screens/${name}-33-challenge-ringing.png` });
        const started = friend.waitForRequest("**/api/turn");
        await friend.getByRole("button", { name: "Open the laptop" }).click();
        expect((await started).postDataJSON()).toMatchObject({ do: "start", levelId: "level-1" });
      });
    });
  }

  test("an unknown challenge simply opens the game, and tonight's crash says so", async ({ page }) => {
    const answered = page.waitForResponse("**/api/board");
    await page.goto("/?beat=nothing");
    expect(await (await answered).json()).toEqual({ challenge: null });
    await expect(page.getByRole("heading", { name: "2:46 AM" })).toBeVisible();
    await expect(page.locator(".invite")).toHaveCount(0);
    await page.goto("/?tonight");
    await expect(page.getByText("Tonight’s crash. Everyone gets the same one.")).toBeVisible();
  });
});
