import { z } from "zod";
import { challengeSchema, refusalSchema, standingSchema, tonightSchema, type Challenge, type Standing, type Tonight } from "@/game/online/standing";

const FAILED = "Can't reach the board. Try again in a moment.";
const answerSchema = z.object({ challenge: challengeSchema.nullable() });

export type StandingAnswer = { readonly success: true; readonly data: Standing } | { readonly success: false; readonly message: string };

const send = (body: object, signal?: AbortSignal): Promise<Response> =>
  fetch("/api/board", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });

export async function askStanding(ask: { readonly callId: string; readonly nickname?: string }, signal?: AbortSignal): Promise<StandingAnswer> {
  try {
    const response = await send(ask, signal);
    const body: unknown = await response.json();
    if (response.ok) return { success: true, data: standingSchema.parse(body) };
    const refusal = refusalSchema.safeParse(body);
    return { success: false, message: refusal.success ? refusal.data.message : FAILED };
  } catch {
    return { success: false, message: FAILED };
  }
}

export async function askChallenge(beat: string, signal: AbortSignal): Promise<Challenge | null> {
  const response = await send({ beat }, signal);
  return response.ok ? answerSchema.parse(await response.json()).challenge : null;
}

export async function askTonight(signal: AbortSignal): Promise<Tonight | null> {
  const response = await send({ tonight: true }, signal);
  return response.ok ? tonightSchema.parse(await response.json()) : null;
}
