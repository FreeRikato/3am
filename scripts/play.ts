import { createInterface } from "node:readline/promises";
import { createSarvamBrain } from "@/game/brain";
import { keywordBrain } from "@/game/brain/fake";
import { createCallDesk, type CallOrder } from "@/game/call";
import { countPoints, countStars } from "@/game/rules";
import { pretendServer } from "@/game/server";
import { languageSchema } from "@/game/shapes";
import { createMemoryStore } from "@/game/store";
import { silentVoice } from "@/game/voice";
import { level1 } from "@/levels/level-1";
import { openSarvam, spendReport } from "./sarvam";

const callId = "terminal";
const useSarvam = process.argv.includes("--sarvam");
const language = languageSchema.parse(process.argv.find((arg) => arg.startsWith("--language="))?.slice(11) ?? "english");
const brain = useSarvam
  ? createSarvamBrain({
      sarvam: openSarvam({ paceMs: 0 }),
      onProblem: (problem) => console.log(`  (${problem})`),
    })
  : keywordBrain;
const store = createMemoryStore();
const desk = createCallDesk({ level: level1, brain, voice: silentVoice, server: pretendServer, store });

const indent = (text: string) => text.split("\n").map((line) => `    ${line}`).join("\n");

async function play(order: CallOrder): Promise<void> {
  for await (const event of desk.answer(order)) {
    if (event.type === "screen") console.log(`\n    $ ${event.command}\n${indent(event.output)}`);
    if (event.type === "error") console.log(`\n  (${event.message})`);
    if (event.type === "line") {
      console.log(`\n${event.who}: ${event.text}`);
      if (event.subtitle !== event.text) console.log(`  (${event.subtitle})`);
    }
  }
}

console.log(`3 AM, level 1. Type what you would say. "hang up" ends the call.${useSarvam ? "" : " This is the free brain, which knows simple English orders only."}`);
await play({ do: "start", callId, language, hints: false });

const input = createInterface({ input: process.stdin });
const prompt = () => process.stdout.write("\nyou: ");
prompt();
for await (const typed of input) {
  const heard = typed.trim();
  const turn = ((await store.load({ callId }))?.turn ?? 0) + 1;
  if (heard) await play(/^hang up$/i.test(heard) ? { do: "hang_up", callId, turn } : { do: "say", callId, turn, text: heard });
  const state = await store.load({ callId });
  if (state?.outcome === "second_call") {
    console.log("\nThe call ends. Later that night, the phone rings again.");
    await play({ do: "pick_up_again", callId });
  } else if (state?.outcome) {
    const now = { level: level1, state };
    console.log(`\nCall over: ${state.outcome}. Stars: ${countStars(now)} of 3. Points: ${countPoints(now)}.`);
    break;
  }
  prompt();
}
input.close();
if (useSarvam) console.log(spendReport());
