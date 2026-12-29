import { expect, test } from "./helpers";

test("the first clip loads alone, then the rest follow", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (/^\/(desk|faces)\//.test(pathname)) asked.push(pathname);
  });
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/desk/wake-2.*", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  expect([...new Set(asked)].sort()).toEqual(["/desk/asleep.webp", "/desk/wake-2.av1.mp4"]);
  release();
  await expect.poll(() => asked).toEqual(expect.arrayContaining(["/desk/ring-2.av1.mp4", "/desk/open-2.av1.mp4", "/desk/landed.webp"]));
  await expect.poll(() => asked.some((path) => path.startsWith("/faces/"))).toBe(true);
});

test("the phone rings and the laptop opens even if the first clip never arrives", async ({ page, player }) => {
  await page.route("**/desk/wake-2.*", () => {});
  await player.ring();
  await expect(page.locator('video:has(source[src="/desk/ring-2.av1.mp4"])')).toHaveAttribute("preload", "auto");
  await player.pickUp();
});

test("browsers may reuse the desk files without asking again", async ({ request }) => {
  const reply = await request.get("/desk/wake-2.av1.mp4");
  expect(reply.status()).toBe(200);
  expect(reply.headers()["cache-control"]).toContain("max-age=86400");
});
