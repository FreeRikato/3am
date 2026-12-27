import type { Sound } from "@/game/shapes";
import type { Voice } from "./index";
import { SAMPLE_RATE, writeWav } from "./wav";

const SECONDS_PER_LETTER = 0.004;

function hum(text: string): Sound {
  const length = Math.round(SAMPLE_RATE * Math.min(3, 0.3 + text.length * SECONDS_PER_LETTER));
  const samples = Float32Array.from({ length }, (_, at) => 0.1 * Math.sin((at * 2 * Math.PI * 180) / SAMPLE_RATE));
  return { audio: Buffer.from(writeWav(samples)).toString("base64"), mimeType: "audio/wav" };
}

export const pretendVoice: Voice = {
  hear: async ({ pretendText = "" }) => pretendText,
  speak: async ({ text }) => hum(text),
  saved: ({ text }) => hum(text),
};
