import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { savedIn, type Saved } from "./saved";

export const RUPEE_CAP = 100;
export type Kind = "think" | "hear" | "speak";

const HEARING_PER_MINUTE = 0.6;
const SPEAKING_PER_1000_CHARACTERS = { "bulbul:v4-flash": 2.4, "bulbul:v3": 3.6 } as const;
export type VoiceModel = keyof typeof SPEAKING_PER_1000_CHARACTERS;
const THINKING_PER_MILLION_IN = 12;
const THINKING_PER_MILLION_OUT = 30;

export const costOfHearing = (seconds: number): number => (Math.ceil(seconds) * HEARING_PER_MINUTE) / 60;

export const costOfSpeaking = (text: string, model: VoiceModel): number => (text.length * SPEAKING_PER_1000_CHARACTERS[model]) / 1000;

type Tokens = { readonly promptTokens: number; readonly completionTokens: number };

export const costOfThinking = ({ promptTokens, completionTokens }: Tokens): number =>
  (promptTokens * THINKING_PER_MILLION_IN + completionTokens * THINKING_PER_MILLION_OUT) / 1_000_000;

export class CapReachedError extends Error {
  override readonly name = "CapReachedError";
}

type Spent = Record<Kind | "total" | "requests", number>;
export type Reservation = { settle(rupees: number): void | Promise<void> };
export type Purse = {
  readonly saved: Saved;
  reserve(kind: Kind, rupees: number): Reservation | Promise<Reservation>;
};
export type FilePurse = Omit<Purse, "reserve"> & {
  readonly cap: number;
  spent(): Spent;
  reserve(kind: Kind, rupees: number): Reservation;
};

type PurseOptions = { readonly folder?: string; readonly cap?: number };

export function openPurse({ folder = join(homedir(), ".3am"), cap = RUPEE_CAP }: PurseOptions = {}): FilePurse {
  const book = join(folder, "purse.txt");
  mkdirSync(folder, { recursive: true });

  const write = (kind: Kind, rupees: number, requests: number) => appendFileSync(book, `${kind} ${rupees.toFixed(6)} ${requests}\n`);

  function spent(): Spent {
    const sums: Spent = { think: 0, hear: 0, speak: 0, total: 0, requests: 0 };
    const lines = existsSync(book) ? readFileSync(book, "utf8").split("\n") : [];
    for (const line of lines) {
      const [kind = "", rupees, requests] = line.split(" ");
      if (kind !== "think" && kind !== "hear" && kind !== "speak") continue;
      sums[kind] += Number(rupees);
      sums.total += Number(rupees);
      sums.requests += Number(requests);
    }
    return sums;
  }

  return {
    saved: savedIn(join(folder, "saved")),
    cap,
    spent,
    reserve(kind, rupees) {
      write(kind, rupees, 1);
      if (spent().total > cap) {
        write(kind, -rupees, -1);
        throw new CapReachedError(`The limit of ${cap} rupees is used up`);
      }
      return { settle: (actual) => write(kind, actual - rupees, 0) };
    },
  };
}

export function purseReport(purse: FilePurse): string {
  const { think, hear, speak, total, requests } = purse.spent();
  const show = (rupees: number) => `₹${rupees.toFixed(2)}`;
  return `Sarvam spend: ${show(total)} of ${show(purse.cap)} (thinking ${show(think)}, hearing ${show(hear)}, speaking ${show(speak)}, ${requests} requests)`;
}
