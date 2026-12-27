import { expect, SIZES, slowSounds, test } from "./helpers";

test.describe("engine", () => {
  for (const [name, viewport] of Object.entries(SIZES)) {
    test(`the desk shows who is speaking, one after the other, on a ${name}`, async ({ player }) => {
      const { page } = player;
      await page.setViewportSize(viewport);
      await slowSounds(page);
      await player.ring();
      await player.pickUp();
      const caption = page.locator("[aria-live=polite]");
      const here = name === "laptop" ? page.getByRole("complementary", { name: "Also on the call" }) : page.locator("header");
      await player.speak("Divya, how full is the disk?");
      await expect(page.getByRole("status")).toHaveText("Divya is speaking");
      await expect(caption).toContainText("Divya");
      await expect(caption).toContainText("Selvam is on that.");
      await expect(caption.locator("[lang=hi]")).toBeVisible();
      await expect(here).toContainText(name === "laptop" ? "Divyaspeaking" : "Divya is speaking. Karthik is on mute");
      await player.shoot(`${name}-23-divya-speaking`);
      await expect(page.getByRole("status")).toHaveText("Selvam is speaking");
      await expect(caption).toContainText("The disk is full. 100 percent.");
      await expect(caption).toHaveAttribute("aria-atomic", "true");
      await expect(page.getByText("Divya: Selvam is on that.")).toBeVisible();
      await player.yourTurn();
      await expect(here).toContainText(name === "laptop" ? "Karthikon mute" : "Karthik and Divya are on mute");
      await player.shoot(`${name}-24-two-spoke`);
    });
  }

  test("holding to talk cuts off everyone at once, and the second line never plays", async ({ player }) => {
    const { page } = player;
    await slowSounds(page);
    await page.addInitScript(() => {
      const log = { started: 0 };
      Object.assign(window, { soundLog: log });
      const { start } = AudioBufferSourceNode.prototype;
      AudioBufferSourceNode.prototype.start = function (...args) {
        log.started += 1;
        start.apply(this, args);
      };
    });
    const started = () => page.evaluate(() => (window as unknown as { soundLog: { started: number } }).soundLog.started);
    await player.ring();
    await player.pickUp();
    await player.speak("Divya, how full is the disk?");
    await expect(page.getByRole("status")).toHaveText("Divya is speaking");
    await page.keyboard.down("Space");
    await expect(page.getByRole("status")).toHaveText("Listening");
    const before = await started();
    await page.waitForTimeout(1500);
    expect(await started()).toBe(before);
    await expect(page.getByText("The disk is full. 100 percent.")).toHaveCount(0);
    await page.keyboard.up("Space");
    await player.yourTurn();
    await expect(page.getByText("Say that again, or type it.")).toHaveCount(0);
  });

  test("talking or hanging up over the last words of a call goes on to the ending, not to an error", async ({ player }) => {
    test.setTimeout(60_000);
    const { page } = player;
    await slowSounds(page);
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
    await expect(page.getByRole("status")).toHaveText("Selvam is speaking");
    await page.getByRole("button", { name: "Hang up" }).click();
    await expect(page.getByText("calling again")).toBeVisible({ timeout: 15_000 });
    await player.pickUp();
    await type("Turn off debug logging");
    await expect(page.getByRole("status")).toHaveText("Selvam is speaking");
    await page.getByRole("button", { name: "Hold to talk" }).focus();
    await page.keyboard.press("Space");
    await expect(page.getByRole("heading", { name: "Fixed for good" })).toBeVisible();
    await expect(page.getByText("3 of 3 stars")).toBeAttached();
  });

  for (const [name, viewport] of Object.entries(SIZES)) {
    test(`Karthik asks what to tell the client, and the skill card shows how it went, on a ${name}`, async ({ player }) => {
      const { page } = player;
      await page.setViewportSize(viewport);
      await player.ring();
      await player.pickUp();
      await player.speak("Any errors?");
      await player.yourTurn();
      await player.speak("What's writing so much?");
      await player.yourTurn();
      await expect(page.locator("[aria-live=polite]")).toContainText("What do I tell the client?");
      await expect(page.getByText(/^Selvam: It's the app log/)).toBeVisible();
      await player.shoot(`${name}-25-karthik-asks`);
      await player.speak("Tell the client the disk is full of logs, we are working on it, not fixed yet");
      await player.yourTurn();
      await expect(page.locator("[aria-live=polite]")).toContainText("Okay, that I can tell them. Thanks.");
      await player.speak("Turn it off, then clear the logs");
      await player.yourTurn();
      await player.speak("Yes");
      await expect(page.getByRole("heading", { name: "Fixed for good" })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole("term").filter({ hasText: "Explain clearly" }).locator("xpath=following-sibling::dd")).toHaveText("Yes");
      await page.screenshot({ path: `.verify/screens/${name}-26-skill-card.png`, fullPage: true });
    });
  }

  for (const [name, viewport] of Object.entries(SIZES)) {
    test(`Divya plays a customer's voice note and says what it means, on a ${name}`, async ({ player }) => {
      const { page } = player;
      await page.setViewportSize(viewport);
      await player.ring();
      await player.pickUp();
      const caption = page.locator("[aria-live=polite]");
      await player.speak("What do customers see?");
      await player.yourTurn();
      await expect(caption).toContainText("There's a voice note too. Should I play it?");
      await player.speak("Yes");
      await expect(caption).toContainText("A customer, in Telugu");
      await expect(caption.locator("[lang=te]")).toBeVisible();
      await expect(page.getByRole("status")).toHaveText("A customer is speaking");
      await expect(page.getByText(name === "laptop" ? "playing a note" : "Divya is playing a voice note. Karthik is on mute")).toBeVisible();
      await player.shoot(`${name}-27-voice-note`);
      await expect(caption).toContainText("So Pay started failing at about 2:27.", { timeout: 15_000 });
      await player.yourTurn();
      await player.shoot(`${name}-28-what-it-means`);
    });

    test(`after every log was deleted, Karthik asks for one in the second call, on a ${name}`, async ({ player }) => {
      const { page } = player;
      await page.setViewportSize(viewport);
      await player.ring();
      await player.pickUp();
      await player.speak("Tell the client it is fixed");
      await player.yourTurn();
      await player.speak("Delete everything");
      await player.yourTurn();
      await player.speak("Yes");
      await expect(page.getByText("calling again")).toBeVisible({ timeout: 15_000 });
      await player.pickUp();
      await expect(page.getByText("Karthik: Hey... I told the client it's fixed, like we said. Now they want the log from when it broke.")).toBeVisible();
      await expect(page.locator("[aria-live=polite]")).toContainText("None left, we deleted them all.");
      await player.shoot(`${name}-29-wants-the-log`);
    });
  }
});
