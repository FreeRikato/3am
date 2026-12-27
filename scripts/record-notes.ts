import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { level1 } from "@/levels/level-1";
import { readWav } from "@/game/voice/wav";
import { openSarvam, spendReport } from "./sarvam";

const VOICES = { telugu: ["te-IN", "shubh"], bengali: ["bn-IN", "roopa"], marathi: ["mr-IN", "ratan"] } as const;
const sarvam = openSarvam({ paceMs: 600 });

for (const { spokenIn, text } of Object.values(level1.notes)) {
  const [language, voiceId] = VOICES[spokenIn];
  const path = `src/levels/notes/${spokenIn}.mp3`;
  if (existsSync(path)) {
    console.log(`already in the repo: ${path}`);
    continue;
  }
  const { audio } = await sarvam.speak({ text, language, voiceId, model: "bulbul:v3" });
  const small = execFileSync("ffmpeg", ["-v", "error", "-i", "-", "-ac", "1", "-ar", "16000", "-b:a", "32k", "-f", "mp3", "-"], { input: Buffer.from(audio, "base64") });
  const wav = execFileSync("ffmpeg", ["-v", "error", "-i", "-", "-ac", "1", "-ar", "16000", "-fflags", "+bitexact", "-flags", "+bitexact", "-c:a", "pcm_s16le", "-f", "wav", "-"], { input: small, maxBuffer: 8_000_000 });
  const clip = new Uint8Array(wav);
  const heard = await sarvam.hear({ audio: clip, seconds: (readWav(clip)?.seconds ?? 10), language });
  writeFileSync(path, small);
  console.log(`${path}  ${small.length} bytes\n  said:  ${text}\n  heard: ${heard}`);
}
console.log(spendReport());
