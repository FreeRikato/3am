import { z } from "zod";
import { openOnline } from "@/game/online";
import { createBoard, REFUSALS, type StandingResult } from "@/game/online/board";
import { LEVELS } from "@/game/online/levels";
import { isLocal, openLocal } from "@/game/online/local";
import { visitOf } from "@/game/online/visitor";

const callId = z.uuid();
const requestSchema = z.union([
  z.strictObject({ callId, nickname: z.string().max(100) }),
  z.strictObject({ callId }),
  z.strictObject({ beat: z.string().max(100) }),
  z.strictObject({ tonight: z.literal(true) }),
]);

const online = openOnline(process.env);
const board = online?.board ?? createBoard({ ...openLocal(), levels: LEVELS, owns: async () => true });

const send = (body: object, { status = 200, cookie }: { readonly status?: number; readonly cookie?: string } = {}) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...(cookie ? { "set-cookie": cookie } : {}) } });

export async function POST(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (!(online ? online.isOurs(request) : isLocal(request)) || !type.startsWith("application/json")) {
    return send({ message: "Only from the game itself" }, { status: 403 });
  }
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return send({ message: "That is not a score" }, { status: 400 });
  const ask = parsed.data;
  if ("beat" in ask) return send({ challenge: await board.challenge(ask.beat) });
  const { visitor, cookie } = visitOf(request);
  if ("tonight" in ask) return send(await board.tonight(visitor), { cookie });
  const result: StandingResult = "nickname" in ask ? await board.enter({ visitor, ...ask }) : await board.look({ visitor, ...ask });
  return result.success ? send(result.data, { cookie }) : send({ message: REFUSALS[result.error] }, { status: 409, cookie });
}
