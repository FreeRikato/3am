import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createSarvamBrain } from "@/game/brain";
import { keywordBrain } from "@/game/brain/fake";
import { createGame } from "@/game/play";
import { pretendServer } from "@/game/server";
import { languageSchema } from "@/game/shapes";
import { createSarvam } from "@/game/sarvam/client";
import { openPurse } from "@/game/sarvam/purse";
import { createMemoryStore } from "@/game/store";
import { level1 } from "@/levels/level-1";

const callId = z.uuid();
const turn = z.int().positive();
const requestSchema = z.discriminatedUnion("do", [
  z.strictObject({ do: z.literal("start"), language: languageSchema }),
  z.strictObject({ do: z.literal("say"), callId, turn, text: z.string().trim().min(1).max(500) }),
  z.strictObject({ do: z.literal("pick_up_again"), callId }),
  z.strictObject({ do: z.literal("hang_up"), callId, turn }),
]);

const key = process.env.SARVAM_API_KEY;
const game = createGame({
  level: level1,
  brain: key ? createSarvamBrain({ sarvam: createSarvam({ key, purse: openPurse(), baseUrl: process.env.SARVAM_BASE_URL }) }) : keywordBrain,
  server: pretendServer,
  store: createMemoryStore(),
});

const isLocal = (request: Request): boolean =>
  /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.headers.get("host") ?? "") &&
  request.headers.get("content-type")?.startsWith("application/json") === true;

function play(order: z.infer<typeof requestSchema>) {
  switch (order.do) {
    case "start":
      return game.start({ callId: randomUUID(), language: order.language });
    case "say":
      return game.say({ callId: order.callId, turn: order.turn, heard: order.text });
    case "pick_up_again":
      return game.pickUpAgain(order);
    case "hang_up":
      return game.hangUp(order);
  }
}

export async function POST(request: Request) {
  if (!isLocal(request)) return Response.json({ message: "Only on this machine for now" }, { status: 403 });
  const order = requestSchema.safeParse(await request.json().catch(() => null));
  if (!order.success) return Response.json({ message: "That is not a turn" }, { status: 400 });
  return Response.json({ events: await play(order.data) });
}
