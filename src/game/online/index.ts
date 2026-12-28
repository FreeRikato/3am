import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { CallDesk, CallOrder } from "@/game/call";
import type { GameEvent } from "@/game/shapes";
import { createDoor } from "./door";
import { createSharedPurse } from "./purse";
import { openRedis } from "./redis";
import { createRedisStore } from "./store";

const COOKIE = "visitor";
const COOKIE_RULES = `Path=/; Max-Age=${365 * 24 * 60 * 60}; HttpOnly; Secure; SameSite=Strict`;
const settingsSchema = z.object({ UPSTASH_REDIS_REST_URL: z.url(), UPSTASH_REDIS_REST_TOKEN: z.string().min(1), PUBLIC_HOST: z.string().min(1) });

type Visiting = {
  readonly order: CallOrder;
  readonly free: boolean;
  readonly visitor: string;
  readonly desk: CallDesk;
  readonly freeDesk: CallDesk;
  readonly signal: AbortSignal;
};

export function openOnline(env: Readonly<Record<string, string | undefined>>) {
  if (!env.UPSTASH_REDIS_REST_URL) return null;
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token, PUBLIC_HOST: publicHost } = settingsSchema.parse(env);
  const redis = openRedis({ url, token });
  const purse = createSharedPurse({ redis });
  const door = createDoor({ redis, purse });

  async function* letIn({ order, free, visitor, desk, freeDesk, signal }: Visiting): AsyncGenerator<GameEvent> {
    const { callId } = order;
    if (order.do === "hang_up") {
      await door.leave(callId);
      return yield* freeDesk.answer(order, signal);
    }
    if (order.do === "start") {
      const answer = await door.startCall({ visitor, callId });
      if (answer === "open") return yield* desk.answer(order, signal);
      yield desk.refuse(order, answer);
      if (answer !== "busy") yield* freeDesk.answer(order, signal);
      return;
    }
    if (free) return yield* freeDesk.answer(order, signal);
    const answer = order.do === "rewind" ? await door.rewind({ visitor, from: order.from.callId, callId }) : await door.takeTurn({ visitor, callId });
    if (answer === "open") return yield* desk.answer(order, signal);
    if (answer === "no_pass") return yield* freeDesk.answer(order, signal);
    yield desk.refuse(order, answer);
  }

  return {
    store: createRedisStore(redis),
    purse,
    isOurs(request: Request): boolean {
      const origin = request.headers.get("origin");
      return request.headers.get("host") === publicHost && origin !== null && URL.canParse(origin) && new URL(origin).host === publicHost;
    },
    visitOf(request: Request) {
      const sent = request.headers.get("cookie")?.split(/; */).find((one) => one.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
      const known = z.uuid().safeParse(sent);
      const visitor = known.success ? known.data : randomUUID();
      return { visitor, cookie: `${COOKIE}=${visitor}; ${COOKIE_RULES}` };
    },
    async *answer(visiting: Visiting): AsyncGenerator<GameEvent> {
      for await (const event of letIn(visiting)) {
        if (event.type === "ended" && event.outcome !== "second_call") await door.leave(event.callId);
        yield event;
      }
    },
  };
}
