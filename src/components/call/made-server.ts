import { refusalSchema } from "@/game/online/standing";
import { madeAnswerSchema } from "@/game/shapes/made";
import type { Language } from "@/game/shapes";
import { MADE } from "./level-words";

type Made = { readonly levelId?: string; readonly madeId?: string | null; readonly note: string };

const READY = "Your level is ready. Open the laptop.";
const UNREACHED: Made = { levelId: "level-2", madeId: null, note: "We could not make a level this time, so this is one of ours." };

export async function askForLevel(ask: { readonly language: Language; readonly outage?: string }, signal: AbortSignal): Promise<Made> {
  try {
    const response = await fetch("/api/made", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ask), signal });
    const body: unknown = await response.json();
    if (response.ok) {
      const { levelId, madeId, note } = madeAnswerSchema.parse(body);
      return { levelId, madeId, note: note ?? (levelId === MADE ? READY : UNREACHED.note) };
    }
    const refusal = refusalSchema.safeParse(body);
    return refusal.success ? { note: refusal.data.message } : UNREACHED;
  } catch {
    return UNREACHED;
  }
}
