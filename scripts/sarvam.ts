import { createSarvam, type Sarvam } from "@/game/sarvam/client";
import { openPurse, purseReport } from "@/game/sarvam/purse";
import type { Saved } from "@/game/sarvam/saved";

export const RESULTS_FOLDER = ".sarvam";

const purse = openPurse();
const before = purse.spent().total;

export const spendReport = (): string => `${purseReport(purse)}. This run: ₹${(purse.spent().total - before).toFixed(2)}`;
export const rupeesLeft = (): number => purse.cap - purse.spent().total;

const watched = (onSaved: NonNullable<PaidOptions["onSaved"]>): Saved => ({
  read(name) {
    const answer = purse.saved.read(name);
    if (answer !== null) onSaved(name, answer);
    return answer;
  },
  write(name, answer) {
    purse.saved.write(name, answer);
    onSaved(name, answer);
  },
});

type PaidOptions = { readonly paceMs: number; readonly latencies?: number[]; readonly onSaved?: (name: string, answer: unknown) => void };

export function openSarvam({ paceMs, latencies, onSaved }: PaidOptions): Sarvam {
  const key = process.env.SARVAM_API_KEY;
  if (!key) {
    console.error("SARVAM_API_KEY is not set.");
    process.exit(1);
  }
  return createSarvam({
    key,
    purse: onSaved ? { ...purse, saved: watched(onSaved) } : purse,
    paceMs,
    baseUrl: process.env.SARVAM_BASE_URL,
    onLatency: (_, milliseconds) => latencies?.push(milliseconds),
  });
}

export function percentile(values: readonly number[], share: number): number {
  const sorted = values.toSorted((a, b) => a - b);
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0);
}
