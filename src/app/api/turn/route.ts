import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createSarvamBrain } from "@/game/brain";
import { keywordBrain } from "@/game/brain/fake";
import { createCallDesk, type CallOrder } from "@/game/call";
import { createSarvam } from "@/game/sarvam/client";
import { openPurse } from "@/game/sarvam/purse";
import { pretendServer } from "@/game/server";
import { languageSchema, levelIdSchema, teamNamesSchema } from "@/game/shapes";
import { createSarvamStoryBrain } from "@/game/stories/sarvam";
import { openOnline } from "@/game/online";
import { createCallMarks } from "@/game/online/board";
import { isLocal, openLocal } from "@/game/online/local";
import { createMadeShelf } from "@/game/online/made";
import { createSarvamVoice, silentVoice } from "@/game/voice";
import { pretendVoice } from "@/game/voice/fake";
import { level1 } from "@/levels/level-1";

const callId = z.uuid();
const turn = z.int().positive();
const free = z.boolean().default(false);
const requestSchema = z.discriminatedUnion("do", [
  z.strictObject({ do: z.literal("start"), language: languageSchema, hints: z.boolean(), names: teamNamesSchema.optional(), levelId: levelIdSchema.optional(), madeId: z.uuid().optional() }),
  z.strictObject({ do: z.literal("say"), callId, turn, text: z.string().trim().min(1).max(500), free }),
  z.strictObject({ do: z.enum(["hint", "nudge"]), callId, turn, free }),
  z.strictObject({ do: z.literal("pick_up_again"), callId, free }),
  z.strictObject({ do: z.literal("hang_up"), callId, turn }),
  z.strictObject({ do: z.literal("rewind"), from: z.strictObject({ callId, turn }), free }),
]);
const spokenSchema = z.strictObject({ callId, turn: z.coerce.number().pipe(turn) });
const MAX_AUDIO_BYTES = 1_100_000;

const pretend = process.env.PRETEND_SARVAM === "1";
const key = process.env.SARVAM_API_KEY;
const online = openOnline(process.env);
const local = openLocal();
const marks = createCallMarks(local);
const parts = { level: level1, server: pretendServer, store: online?.store ?? local.store, readMade: (online?.made ?? createMadeShelf(local)).read };

function openDesks() {
  if (pretend) {
    const desk = createCallDesk({ ...parts, brain: keywordBrain, voice: pretendVoice });
    return { desk, freeDesk: desk };
  }
  if (!key) {
    const desk = createCallDesk({ ...parts, brain: keywordBrain, voice: silentVoice, notice: "no_key" });
    return { desk, freeDesk: desk };
  }
  const sarvam = createSarvam({ key, purse: online?.purse ?? openPurse(), baseUrl: process.env.SARVAM_BASE_URL, onFailure: (what) => console.warn(`Sarvam ${what}`) });
  const voice = createSarvamVoice(sarvam);
  const savedOnly = { ...silentVoice, saved: voice.saved, speak: async (line: Parameters<typeof voice.saved>[0]) => voice.saved(line) };
  return {
    desk: createCallDesk({ ...parts, voice, brain: createSarvamBrain({ sarvam }), storyBrain: createSarvamStoryBrain({ sarvam }) }),
    freeDesk: createCallDesk({ ...parts, voice: savedOnly, brain: keywordBrain }),
  };
}

const { desk, freeDesk } = openDesks();

async function* answer({ order, free: isFree }: Ask, signal: AbortSignal) {
  if (order.do === "start") await marks.started(order.callId);
  if (isFree && order.do !== "hang_up") await marks.playedFree(order.callId);
  yield* (isFree ? freeDesk : desk).answer(order, signal);
}

type Ask = { readonly order: CallOrder; readonly free: boolean };

async function readSpoken(request: Request): Promise<Ask | null> {
  const where = spokenSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!where.success || Number(request.headers.get("content-length") ?? Infinity) > MAX_AUDIO_BYTES) return null;
  const audio = new Uint8Array(await request.arrayBuffer());
  const pretendText = pretend ? decodeURIComponent(request.headers.get("x-pretend-heard") ?? "") : undefined;
  return { order: { do: "speak", ...where.data, audio, pretendText }, free: false };
}

async function readTyped(request: Request): Promise<Ask | null> {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return null;
  const { data } = parsed;
  if (data.do === "start") return { order: { ...data, callId: randomUUID() }, free: false };
  if (data.do === "hang_up") return { order: data, free: true };
  const { free: isFree, ...order } = data;
  if (order.do === "rewind") return { order: { ...order, callId: randomUUID() }, free: isFree };
  return { order, free: isFree };
}

export async function POST(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  const isWav = type === "audio/wav";
  if (!(online ? online.isOurs(request) : isLocal(request)) || !(isWav || type.startsWith("application/json"))) {
    return Response.json({ message: "Only from the game itself" }, { status: 403 });
  }
  const ask = isWav ? await readSpoken(request) : await readTyped(request);
  if (!ask) return Response.json({ message: "That is not a turn" }, { status: 400 });
  const visit = online?.visitOf(request);
  const events = online && visit ? online.answer({ ...ask, visitor: visit.visitor, desk, freeDesk, signal: request.signal }) : answer(ask, request.signal);
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const next = await events.next();
      if (next.done) controller.close();
      else controller.enqueue(encoder.encode(`${JSON.stringify(next.value)}\n`));
    },
    async cancel() {
      await events.return(undefined);
    },
  });
  return new Response(body, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", ...(visit ? { "set-cookie": visit.cookie } : {}) } });
}
