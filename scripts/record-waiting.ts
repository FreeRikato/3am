import { languageSchema } from "@/game/shapes";
import { createSarvamVoice, waitingLinesIn } from "@/game/voice";
import { level1 } from "@/levels/level-1";
import { openSarvam, spendReport } from "./sarvam";

const voice = createSarvamVoice(openSarvam({ paceMs: 600 }));

async function record(line: Parameters<typeof voice.saved>[0]) {
  const isSaved = voice.saved(line) !== null;
  await voice.speak(line);
  console.log(`${isSaved ? "saved already" : "recorded"}  ${line.who}  ${line.text}`);
}

for (const language of languageSchema.options) {
  for (const { who, text } of waitingLinesIn(language)) await record({ who, text, language });
}
const { karthik, divya } = level1.team;
for (const text of Object.values(karthik)) if (!text.includes("{")) await record({ who: "karthik", text, language: "english" });
for (const { hindi } of Object.values(divya)) if (!hindi.includes("{")) await record({ who: "divya", text: hindi, language: "hindi" });
console.log(spendReport());
