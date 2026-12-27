import { languageSchema } from "@/game/shapes";
import { createSarvamVoice, waitingLines } from "@/game/voice";
import { level1 } from "@/levels/level-1";
import { openSarvam, spendReport } from "./sarvam";

const voice = createSarvamVoice(openSarvam({ paceMs: 600 }));

for (const language of languageSchema.options) {
  const openings = [level1.lines.opening_first[language]];
  for (const text of [...waitingLines[language].map((line) => line.text), ...openings]) {
    const isSaved = voice.saved({ text, language }) !== null;
    await voice.speak({ text, language });
    console.log(`${isSaved ? "saved already" : "recorded"}  ${language}  ${text}`);
  }
}
console.log(spendReport());
