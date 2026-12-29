import { expect, test as base, type Page } from "@playwright/test";

export const SCREENSHOTS = ".verify/screens";
export const SIZES = { laptop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const;

type Player = {
  readonly page: Page;
  ring(): Promise<void>;
  pickUp(): Promise<void>;
  speak(words: string, key?: "Space" | "Enter"): Promise<void>;
  yourTurn(): Promise<void>;
  shoot(name: string): Promise<void>;
  speakIn(language: string): Promise<void>;
  turnHintsOff(): Promise<void>;
  pickProblem(name: string): Promise<void>;
};

export const slowSounds = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...args) {
      this.playbackRate.value = 0.2;
      start.apply(this, args);
    };
  });

async function speakIn(page: Page, language: string) {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("dialog").getByText(language, { exact: true }).first().click();
  await expect(page.getByRole("radio", { name: language })).toBeChecked();
  await page.getByRole("button", { name: "Done" }).click();
}

export async function turnHintsOff(page: Page) {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("dialog").getByText("Hints", { exact: true }).click();
  await expect(page.getByRole("switch", { name: "Hints" })).not.toBeChecked();
  await page.getByRole("button", { name: "Done" }).click();
}

export const test = base.extend<{ errors: string[]; player: Player }>({
  errors: [
    async ({ page }, give) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
      await give(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
  player: async ({ page }, give) => {
    let heard = "";
    await page.route("**/api/turn?*", (route) =>
      route.continue({ headers: { ...route.request().headers(), "x-pretend-heard": encodeURIComponent(heard) } }),
    );
    const yourTurn = () => expect(page.getByRole("status")).toHaveText("Your turn", { timeout: 15_000 });
    await give({
      page,
      yourTurn,
      async ring() {
        await page.goto("/");
        await page.getByRole("heading", { name: "2:46 AM" }).click();
        await expect(page.getByRole("button", { name: "Open the laptop" })).toBeVisible();
      },
      speakIn: (language) => speakIn(page, language),
      turnHintsOff: () => turnHintsOff(page),
      async pickProblem(name) {
        await page.getByRole("button", { name: "Change problem" }).click();
        await page.getByRole("dialog").getByRole("button", { name }).click();
      },
      async pickUp() {
        await page.getByRole("button", { name: "Open the laptop" }).click();
        await yourTurn();
        await expect(page.getByRole("button", { name: "Hold to talk" })).toBeVisible();
      },
      async speak(words, key = "Space") {
        heard = words;
        await page.getByRole("button", { name: "Hold to talk" }).focus();
        await page.keyboard.down(key);
        await expect(page.getByRole("button", { name: "Let go to send" })).toBeVisible();
        await page.waitForTimeout(500);
        await page.keyboard.up(key);
      },
      async shoot(name) {
        await page.waitForTimeout(450);
        await page.screenshot({ path: `${SCREENSHOTS}/${name}.png` });
      },
    });
  },
});
export { expect };
