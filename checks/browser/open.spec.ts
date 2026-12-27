import { expect, test } from "./helpers";

test.describe("scaffold", () => {
  test("the page opens on a dark clock with no page errors", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "2:46 AM" })).toBeVisible();
  });
});
