import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import type { Language } from "@/game/shapes";
import { openSarvam, percentile, RESULTS_FOLDER, spendReport } from "./sarvam";

const PORT = 3061;
const HOME = `http://localhost:${PORT}`;

type RealCall = { readonly name: string; readonly language: Language; readonly code: string; readonly voiceId: string; readonly says: readonly string[] };
type Turn = Record<"said" | "heard" | "answer" | "problem", string> & Record<"firstSound" | "realAnswer", number | null>;
const calls: readonly RealCall[] = [
  {
    name: "tamil",
    language: "tamil",
    code: "ta-IN",
    voiceId: "vijay_ta_narration",
    says: ["Customers என்ன சொல்றாங்க?", "Logs-ல என்ன error வருது?", "எது இவ்ளோ space எடுக்குது?", "Disk full ஆயிடுச்சுன்னு சொல்லு, இன்னும் பாத்துட்டு இருக்கோம்.", "Debug logging off பண்ணு, அப்புறம் பழைய logs delete பண்ணு.", "ஆமா, பண்ணு."],
  },
  {
    name: "hindi",
    language: "hindi",
    code: "hi-IN",
    voiceId: "ishita_enhi_companion",
    says: ["Divya, orders आ रहे हैं क्या?", "Disk कितनी full है?", "पुराने logs delete करो, last चार घंटे के रखो।", "हाँ, कर दो।", "Debug logging बंद कर दो।"],
  },
  {
    name: "english",
    language: "english",
    code: "en-IN",
    voiceId: "simran_enhi_companion",
    says: ["How many errors are in the app log?", "What's in the config file?", "Tell them the disk is full, and we're still working on it.", "Turn off debug logging, then clear the old logs.", "Yes, go ahead."],
  },
  {
    name: "already-deleted",
    language: "tamil",
    code: "ta-IN",
    voiceId: "vijay_ta_narration",
    says: ["பழைய logs எல்லாம் delete பண்ணு.", "நான் பழைய logs-அ delete பண்ணிட்டேன்.", "ஆமா, பண்ணு."],
  },
];

const chosen = calls.filter(({ name }) => process.argv.length < 3 || process.argv.includes(name));
const sarvam = openSarvam({ paceMs: 300 });

function speakThroughMic() {
  const audio = new AudioContext();
  const microphone = audio.createMediaStreamDestination();
  navigator.mediaDevices.getUserMedia = async () => microphone.stream;
  const lines: string[] = [];
  new MutationObserver(() => {
    const line = document.querySelector("[aria-live=polite]")?.textContent ?? "";
    if (line && line !== lines.at(-1)) lines.push(line);
  }).observe(document, { subtree: true, childList: true, characterData: true });
  Object.assign(window, {
    takeLines: () => lines.splice(0),
    async speakClip(address: string) {
      const buffer = await audio.decodeAudioData(await (await fetch(address)).arrayBuffer());
      const clip = audio.createBufferSource();
      clip.buffer = buffer;
      clip.connect(microphone);
      await new Promise((done) => {
        clip.onended = done;
        clip.start();
      });
    },
  });
}

async function playCall(page: Page, { language, code, voiceId, says }: RealCall) {
  const status = page.getByRole("status");
  const yourTurn = () => status.filter({ hasText: "Your turn" }).waitFor({ timeout: 40_000 });
  await page.goto(HOME);
  await page.getByRole("heading", { level: 1 }).click();
  await page.getByRole("button", { name: "Open the laptop" }).waitFor();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.locator("input[name=language]").nth(["tamil", "hindi", "english"].indexOf(language)).check({ force: true });
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Open the laptop" }).click();
  await yourTurn();
  const takeLines = () => page.evaluate<string[]>("takeLines()");
  console.log(`\n${language}, picking up\n  ${(await takeLines()).join("\n  ")}`);
  const turns: Turn[] = [];
  for (const text of says) {
    const { audio, mimeType } = await sarvam.speak({ text, language: code, voiceId });
    await page.keyboard.down("Space");
    await page.waitForTimeout(150);
    await page.evaluate(`speakClip("data:${mimeType};base64,${audio}")`);
    await page.waitForTimeout(150);
    await page.keyboard.up("Space");
    await status.filter({ hasText: "One moment" }).waitFor();
    await Promise.race([yourTurn(), page.getByText("Play again").waitFor(), page.getByText("calling again").waitFor()]);
    const heard = await page.getByText(/^You: /).innerText({ timeout: 500 }).catch(() => "(screen changed)");
    const said = (await takeLines()).join("\n");
    const problem = await page.locator("footer [role=alert]").innerText({ timeout: 500 }).catch(() => "");
    const times = await page.evaluate(() => {
      const last = (name: string) => performance.getEntriesByName(name).at(0)?.duration ?? null;
      const found = { firstSound: last("first sound"), realAnswer: last("real answer") };
      performance.clearMeasures();
      return found;
    });
    turns.push({ said: text, heard, answer: said, problem, ...times });
    console.log(`\n${language}: ${text}\n  ${heard}\n  ${said.replaceAll("\n", "\n  ")}${problem ? `\n  ! ${problem}` : ""}\n  first sound ${Math.round(times.firstSound ?? 0)} ms, real answer ${Math.round(times.realAnswer ?? 0)} ms`);
    if (await page.getByText("calling again").isVisible()) {
      await page.getByRole("button", { name: "Open the laptop" }).click();
      await yourTurn();
      console.log(`\n${language}, second call\n  ${(await takeLines()).join("\n  ")}`);
    }
  }
  await page.getByText("Play again").waitFor({ timeout: 15_000 }).catch(() => {});
  const ending = (await page.locator("main").innerText()).replaceAll("\n", " | ").slice(0, 160);
  console.log(`\n${language} ended: ${ending}`);
  return { language, turns, ending };
}

const server = spawn("node_modules/.bin/next", ["start", "--hostname", "127.0.0.1", "--port", String(PORT)], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "ignore", "inherit"] });
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
try {
  while (!(await fetch(HOME).catch(() => null))?.ok) await new Promise((done) => setTimeout(done, 200));
  const played: Awaited<ReturnType<typeof playCall>>[] = [];
  for (const call of chosen) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on("pageerror", (error) => console.log(`PAGE ERROR ${error.message}`));
    await page.addInitScript(speakThroughMic);
    played.push(await playCall(page, call));
    await page.close();
  }
  const times = (name: "firstSound" | "realAnswer") =>
    played.flatMap((call) => call.turns.map((turn) => turn[name])).filter((time) => time !== null);
  for (const [name, label] of [["firstSound", "First sound"], ["realAnswer", "Real answer"]] as const) {
    const all = times(name);
    console.log(`${label}: median ${percentile(all, 0.5)} ms, slowest ${percentile(all, 1)} ms, over ${all.length} turns`);
  }
  mkdirSync(RESULTS_FOLDER, { recursive: true });
  writeFileSync(`${RESULTS_FOLDER}/real-calls-${Date.now()}.json`, `${JSON.stringify(played, null, 2)}\n`);
} finally {
  await browser.close();
  server.kill();
  console.log(spendReport());
}
