import { expect, SIZES, test } from "./helpers";

test.describe("engine", () => {
  for (const [name, viewport] of Object.entries(SIZES)) {
    test.describe(name, () => {
      test.use({ viewport });

      test(`names, language and hints are set in one place and kept for next time, on a ${name}`, async ({ player }) => {
        const { page } = player;
        await player.ring();
        await player.shoot(`${name}-50-ringing`);
        await page.getByRole("button", { name: "Change problem" }).click();
        await player.shoot(`${name}-51-problems`);
        await page.keyboard.press("Escape");
        await expect(page.getByRole("button", { name: "Change problem" })).toBeFocused();
        await page.getByRole("button", { name: "Settings" }).click();
        await player.shoot(`${name}-52-settings`);
        await page.getByRole("dialog").getByText("తెలుగు").click();
        await page.getByRole("dialog").getByText("Hints", { exact: true }).click();
        await page.getByLabel("Fixes the server").fill("Divya");
        await page.getByRole("button", { name: "Done" }).click();
        await expect(page.getByRole("alert").filter({ hasText: "three different names" })).toBeVisible();
        await page.getByLabel("Fixes the server").fill("Ravi");
        await page.getByLabel("Calls you").fill("Asha");
        await page.getByRole("button", { name: "Done" }).click();
        await expect(page.getByText("Asha is calling")).toBeAttached();
        await page.reload();
        await page.getByRole("heading", { name: "2:46 AM" }).click();
        await expect(page.getByRole("button", { name: "Settings" })).toContainText("తెలుగు");
        await expect(page.getByText("Asha is calling")).toBeAttached();
        await player.pickUp();
        await expect(page.locator(".person figcaption").first()).toContainText("Ravi");
        await expect(page.locator("[data-slot=hint]")).toHaveCount(0);
      });
    });
  }
});
