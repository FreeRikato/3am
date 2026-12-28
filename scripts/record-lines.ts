import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startCall } from "@/game/rules";
import { sayDivya, sayKarthik } from "@/game/rules/team";
import { SHIPPED } from "@/game/sarvam/saved";
import { languageSchema, type DivyaLineId, type KarthikLineId } from "@/game/shapes";
import { createSarvamVoice, waitingLinesIn } from "@/game/voice";
import { level1 } from "@/levels/level-1";
import { openSarvam, spendReport } from "./sarvam";

mkdirSync(SHIPPED, { recursive: true });
const ship = (name: string, answer: unknown) => writeFileSync(join(SHIPPED, `${name}.json`), JSON.stringify(answer));
const voice = createSarvamVoice(openSarvam({ paceMs: 600, onSaved: ship }));

async function record(line: Parameters<typeof voice.saved>[0]) {
  const isSaved = voice.saved(line) !== null;
  await voice.speak(line);
  console.log(`${isSaved ? "saved already" : "recorded"}  ${line.who}  ${line.text}`);
}

for (const language of languageSchema.options) {
  for (const { who, text } of waitingLinesIn(language)) await record({ who, text, language });
}

const now = { level: level1, state: startCall({ level: level1, callId: "record", language: "english", hints: true }) };
const isKarthiks = (id: string): id is KarthikLineId => id in level1.team.karthik;
const isDivyas = (id: string): id is DivyaLineId => id in level1.team.divya;
for (const id of Object.keys(level1.team.karthik).filter(isKarthiks)) {
  for (const name of id === "hand_over" ? ["Selvam", "Divya"] : [""]) await record({ who: "karthik", text: sayKarthik(now, id, { name }).text, language: "english" });
}
for (const id of Object.keys(level1.team.divya).filter(isDivyas)) {
  for (const name of id === "hand_over" ? ["Selvam", "Karthik"] : [""]) await record({ who: "divya", text: sayDivya(now, id, { name }).text, language: "hindi" });
}
for (const { means } of Object.values(level1.notes)) await record({ who: "divya", text: means.hindi.replace("{since}", "2:27"), language: "hindi" });
console.log(spendReport());
