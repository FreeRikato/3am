import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";

export const SARVAM_CALL_CAP = 1500;
export const SARVAM_FOLDER = ".sarvam";
const COUNTER = `${SARVAM_FOLDER}/calls.json`;
const TIMEOUT_MS = 8000;
const MAX_WAITS = 2;
const counterSchema = z.object({ used: z.int().nonnegative() });

export const callsUsed = (): number =>
  existsSync(COUNTER) ? counterSchema.parse(JSON.parse(readFileSync(COUNTER, "utf8"))).used : 0;

const wait = (milliseconds: number) => new Promise((done) => setTimeout(done, milliseconds));

export function countedFetch(gapMs: number) {
  const latencies: number[] = [];
  let nextStart = 0;

  async function takeSlot() {
    const start = Math.max(Date.now(), nextStart);
    nextStart = start + gapMs;
    await wait(start - Date.now());
    const used = callsUsed();
    if (used >= SARVAM_CALL_CAP) {
      console.error(`Stopped: all ${SARVAM_CALL_CAP} Sarvam calls are used.`);
      process.exit(1);
    }
    mkdirSync(SARVAM_FOLDER, { recursive: true });
    writeFileSync(COUNTER, JSON.stringify({ used: used + 1 }));
  }

  const send = async (url: string, init: RequestInit): Promise<Response> => {
    for (let waits = 0; ; waits += 1) {
      await takeSlot();
      const from = performance.now();
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (response.status !== 429 || waits === MAX_WAITS) {
        latencies.push(performance.now() - from);
        return response;
      }
      const seconds = Number(response.headers.get("retry-after")) || 20;
      nextStart = Math.max(nextStart, Date.now() + seconds * 1000);
    }
  };
  return { send, latencies };
}

export function sarvamKey(): string {
  const key = process.env.SARVAM_API_KEY;
  if (key) return key;
  console.error("SARVAM_API_KEY is not set.");
  process.exit(1);
}

export function percentile(values: readonly number[], share: number): number {
  const sorted = values.toSorted((a, b) => a - b);
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0);
}
