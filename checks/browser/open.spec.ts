import { expect, test } from "@playwright/test";

test.describe("scaffold", () => {
  test("the page opens with a pretend microphone and no page errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "2:46 AM" })).toBeVisible();

    const microphone = await page.evaluate(async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const states = stream.getAudioTracks().map((track) => track.readyState);
      stream.getTracks().forEach((track) => track.stop());
      return states;
    });
    expect(microphone).toEqual(["live"]);
    expect(errors).toEqual([]);
  });
});
