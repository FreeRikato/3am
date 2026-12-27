import { readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { createSarvamBrain } from "@/game/brain";
import { createGame } from "@/game/play";
import { countPoints, countStars } from "@/game/rules";
import { pretendServer } from "@/game/server";
import { languageSchema, type GameEvent, type GameState, type Language } from "@/game/shapes";
import { createMemoryStore } from "@/game/store";
import { level1 } from "@/levels/level-1";
import { callsUsed, countedFetch, SARVAM_CALL_CAP, SARVAM_FOLDER, sarvamKey } from "./sarvam-budget";

const MAX_TURNS = 11;
const AT_ONCE = 5;
const STUCK_TURNS = 3;
const KEEP_BACK = 5;
const callsLeft = () => SARVAM_CALL_CAP - callsUsed() - KEEP_BACK > 0;
const runs = Number(process.argv.find((arg) => arg.startsWith("--runs="))?.slice(7) ?? 5);

const players = {
  calm: "You are a calm, experienced engineer. You look before you touch anything, ask why it happened, and fix the cause as well as the symptom.",
  panicked: "You are panicking. You want orders back this second. You give short, rushed orders, sometimes change your mind, and rarely ask why.",
  clueless: "You are new and don't know servers. You ask what words mean, ask your teammate what to do, and follow hints you are given.",
  reckless: "You are reckless. You want everything deleted or restarted right now, always say yes, and never check anything.",
} as const;
type Player = keyof typeof players;

const { send } = countedFetch(500);
const key = sarvamKey();
const baseUrl = process.env.SARVAM_BASE_URL ?? "https://api.sarvam.ai";
const answerSchema = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) });

async function nextWords(player: Player, language: Language, heard: string): Promise<string> {
  const system = `${players[player]}
You are on a phone call at 3 AM. The shop app is down and nobody can order. Selvam has the server open and does what you ask. You can only talk.
Speak ${language === "english" ? "English" : `everyday ${language} mixed with English tech words`}. Reply with only what you say next, one short sentence. Do not repeat an order that was already done.
If you think it is truly over, or you give up, reply exactly: HANG UP`;
  const body = {
    model: "sarvam-105b-conversations",
    temperature: 0.8,
    max_tokens: 80,
    messages: [{ role: "system", content: system }, { role: "user", content: `The call so far:\n${heard}\n\nWhat do you say next?` }],
  };
  const headers = { "content-type": "application/json", "api-subscription-key": key };
  const response = await send(`${baseUrl}/v2/chat/completions`, { method: "POST", headers, body: JSON.stringify(body) }).catch(() => null);
  const answer = answerSchema.safeParse(response?.ok ? await response.json() : null);
  return answer.success ? (answer.data.choices[0]?.message.content.trim().slice(0, 300) ?? "") : "";
}

async function playOne(player: Player, language: Language, run: number) {
  const callId = `${player}-${run}`;
  const sarvam = createSarvamBrain({ key, baseUrl, fetch: send });
  const lines = { written: 0, replaced: [] as string[] };
  const game = createGame({
    level: level1,
    brain: run === 0 ? sarvam : { ...sarvam, writeLine: async ({ example }) => example },
    server: pretendServer,
    store: createMemoryStore(),
    onLine: ({ written, used }) => {
      if (run !== 0) return;
      lines.written += 1;
      if (written !== used) lines.replaced.push(`${written.text} / ${written.subtitle}`);
    },
  });
  const talk: string[] = [];
  const outcomes: string[] = [];
  let state: GameState | null = null;
  let unclear = 0;
  let longestUnclear = 0;
  const take = (events: readonly GameEvent[]) => {
    for (const event of events) {
      if (event.type === "heard") talk.push(`You: ${event.text}`);
      if (event.type === "screen") talk.push(`[On his screen] $ ${event.command}\n${event.output}`);
      if (event.type === "line") talk.push(`${event.who}: ${event.text}`);
      if (event.type === "state") state = event.state;
      if (event.type === "ended") outcomes.push(event.outcome);
    }
    const said = events.find((event) => event.type === "line" && event.who === "selvam");
    if (!events.some((event) => event.type === "heard")) return;
    unclear = said?.type === "line" && said.subtitle === level1.lines.unclear.english ? unclear + 1 : 0;
    longestUnclear = Math.max(longestUnclear, unclear);
  };
  const now = (): GameState => {
    if (!state) throw new Error("The call did not start");
    return state;
  };
  take(await game.start({ callId, language }));
  for (let count = 0; count < MAX_TURNS && now().outcome === null && callsLeft(); count += 1) {
    const words = await nextWords(player, language, talk.slice(-12).join("\n"));
    const turn = now().turn + 1;
    if (words.includes("HANG UP")) take(await game.hangUp({ callId, turn }));
    else take(await game.say({ callId, turn, heard: words || "..." }));
    if (now().outcome === "second_call") {
      talk.push("[The call ended. 47 minutes later the phone rings again.]");
      take(await game.pickUpAgain({ callId }));
    }
  }
  const cutShort = now().outcome === null;
  if (cutShort) take(await game.hangUp({ callId, turn: now().turn + 1 }));
  const end = { level: level1, state: now() };
  return {
    player, run, language, outcomes, cutShort, stars: countStars(end), points: countPoints(end), turns: end.state.turn,
    stuck: longestUnclear >= STUCK_TURNS, linesWritten: lines.written, linesReplaced: lines.replaced, talk,
  };
}

const allGames = Array.from({ length: runs }, (_, run) =>
  (["calm", "panicked", "clueless", "reckless"] as const).map((player) => ({ player, run, language: languageSchema.options[run % 3] ?? "english" })),
).flat();
const playedSchema = z.array(z.looseObject({ player: z.string(), run: z.number() }));
const resume = process.argv.includes("--resume");
const playedBefore = resume ? playedSchema.parse(JSON.parse(readFileSync(`${SARVAM_FOLDER}/players.json`, "utf8"))) : [];
const queue = allGames.filter((one) => !playedBefore.some((played) => played.player === one.player && played.run === one.run));
const games: Awaited<ReturnType<typeof playOne>>[] = [];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let next = queue.shift(); next && callsLeft(); next = queue.shift()) {
      games.push(await playOne(next.player, next.language, next.run));
      writeFileSync(`${SARVAM_FOLDER}/players.json`, `${JSON.stringify([...playedBefore, ...games], null, 2)}\n`);
    }
  }),
);

console.log("\nFake players");
for (const player of ["calm", "panicked", "clueless", "reckless"] as const) {
  const own = games.filter((one) => one.player === player);
  const won = own.filter((one) => one.outcomes.at(-1) === "won").length;
  const second = own.filter((one) => one.outcomes.includes("second_call")).length;
  console.log(`${player.padEnd(10)}won ${won}/${own.length}  second call ${second}  stars ${own.map((one) => one.stars).join(" ")}  turns ${own.map((one) => one.turns).join(" ")}  stuck ${own.filter((one) => one.stuck).length}  cut short ${own.filter((one) => one.cutShort).length}`);
}
const written = games.reduce((sum, one) => sum + one.linesWritten, 0);
const replaced = games.reduce((sum, one) => sum + one.linesReplaced.length, 0);
console.log(`Lines written by Sarvam: ${written}, replaced by the level's own line: ${replaced}`);
console.log(`Sarvam calls used: ${callsUsed()} of ${SARVAM_CALL_CAP}`);
