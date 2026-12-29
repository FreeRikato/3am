import type { Browser } from "@playwright/test";
import { FILM } from "./cut";
import { GAME } from "./take";
import type { Band, Card } from "./story";

const STYLE = `
  .shot { position: fixed; inset: 0; z-index: 99; display: flex; flex-direction: column; justify-content: center; color: #f6f1e4; background: #0d1413; }
  .band { padding: 0 64px; border-top: 2px solid #26312f; gap: 2px; }
  .band .label { color: #ffd76a; font-size: 26px; font-weight: 700; line-height: 1.15; }
  .band .text { font-size: 50px; font-weight: 700; line-height: 1.2; }
  .band .english { font-size: 32px; font-weight: 500; line-height: 1.2; opacity: .85; }
  .band .cut { position: absolute; right: 64px; top: 16px; font-size: 22px; font-weight: 500; opacity: .7; }
  .card { padding: 0 150px; gap: 34px; background: linear-gradient(90deg, #0d1413f2 30%, #0d1413a6), url(/desk/asleep.webp) center / cover; }
  .card .big { font-size: 104px; font-weight: 800; line-height: 1; max-width: 1500px; text-wrap: balance; }
  .card .small { font-size: 48px; font-weight: 500; line-height: 1.25; max-width: 1350px; text-wrap: pretty; }
  .card .job { font-size: 46px; font-weight: 500; line-height: 1.2; display: grid; grid-template-columns: 330px 1fr; }
  .card .job b { color: #ffd76a; font-weight: 800; }
`;

const escaped = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

function cardMarkup({ lines }: Card): string {
  const shown = lines.map(({ size, text }) => {
    const [name = "", job] = text.split("|").map(escaped);
    return `<p class="${size}">${job ? `<b>${name}</b><span>${job}</span>` : name}</p>`;
  });
  return `<div class="shot card">${shown.join("")}</div>`;
}

const bandMarkup = ({ label, text, code = "en-IN", english }: Band): string =>
  `<div class="shot band"><p class="cut">Recorded from the real game. Cut for time, never sped up.</p><p class="label">${escaped(label)}</p><p class="text" lang="${code}">${escaped(text)}</p>${english ? `<p class="english">${escaped(english)}</p>` : ""}</div>`;

export async function openPrinter({ browser, site }: { readonly browser: Browser; readonly site: string }) {
  const page = await browser.newPage();
  await page.goto(site, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: STYLE });
  async function print(markup: string, size: { readonly width: number; readonly height: number }, file: string) {
    await page.setViewportSize(size);
    await page.evaluate(async (html) => {
      document.querySelector(".shot")?.remove();
      document.body.insertAdjacentHTML("beforeend", html);
      await document.fonts.ready;
    }, markup);
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: file });
    return file;
  }
  return {
    band: (band: Band, file: string) => print(bandMarkup(band), { width: FILM.width, height: FILM.height - GAME.height }, file),
    card: (card: Card, file: string) => print(cardMarkup(card), FILM, file),
    close: () => page.close(),
  };
}
