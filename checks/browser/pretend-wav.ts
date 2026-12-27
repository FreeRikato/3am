import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { SAMPLE_RATE, writeWav } from "../../src/game/voice/wav";

export function writePretendSpeech(path: string): void {
  const samples = Float32Array.from({ length: SAMPLE_RATE }, (_, at) => 0.5 * Math.sin((at * 2 * Math.PI * 220) / SAMPLE_RATE));
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, writeWav(samples));
}
