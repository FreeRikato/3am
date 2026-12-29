import "server-only";
import { z } from "zod";
import type { CallDesk, CallOrder } from "@/game/call";
import type { GameEvent } from "@/game/shapes";
import { createBoard, createCallMarks } from "./board";
import { createDoor } from "./door";
import { LEVELS } from "./levels";
import { createMadeShelf } from "./made";
import { createSharedPurse } from "./purse";
import { openRedis } from "./redis";
import { createRedisStore } from "./store";
import { visitOf } from "./visitor";

const settingsSchema = z.object({ KV_REST_API_URL: z.url(), KV_REST_API_TOKEN: z.string().min(1), PUBLIC_HOST: z.string().min(1) });

type Visiting = {
  readonly order: CallOrder;
  readonly free: boolean;
  readonly visitor: string;
  readonly desk: CallDesk;
  readonly freeDesk: CallDesk;
  readonly signal: AbortSignal;
};

export function openOnline(env: Readonly<Record<string, string | undefined>>) {
  if (!env.KV_REST_API_URL) return null;
  const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token, PUBLIC_HOST: publicHost } = settingsSchema.parse(env);
  const redis = openRedis({ url, token });
  const purse = createSharedPurse({ redis });
  const door = createDoor({ redis, purse });
  const store = createRedisStore(redis);
  const marks = createCallMarks({ redis });

  async function* letIn({ order, free, visitor, desk, freeDesk, signal }: Visiting): AsyncGenerator<GameEvent> {
    const { callId } = order;
    if (order.do === "hang_up") {
      await door.leave(callId);
      return yield* freeDesk.answer(order, signal);
    }
    if (order.do === "start") {
      const answer = await door.startCall({ visitor, callId });
      if (answer === "open") {
        await marks.started(callId);
        return yield* desk.answer(order, signal);
      }
      yield desk.refuse(order, answer);
      if (answer !== "busy") yield* freeDesk.answer(order, signal);
      return;
    }
    if (free) {
      await marks.playedFree(callId);
      return yield* freeDesk.answer(order, signal);
    }
    const answer = order.do === "rewind" ? await door.rewind({ visitor, from: order.from.callId, callId }) : await door.takeTurn({ visitor, callId });
    if (answer === "open") return yield* desk.answer(order, signal);
    if (answer === "no_pass") {
      await marks.playedFree(callId);
      return yield* freeDesk.answer(order, signal);
    }
    yield desk.refuse(order, answer);
  }

  return {
    store,
    board: createBoard({ redis, store, levels: LEVELS, owns: door.owns }),
    purse,
    made: createMadeShelf({ redis }),
    isOurs(request: Request): boolean {
      const origin = request.headers.get("origin");
      return request.headers.get("host") === publicHost && origin !== null && URL.canParse(origin) && new URL(origin).host === publicHost;
    },
    visitOf,
    async *answer(visiting: Visiting): AsyncGenerator<GameEvent> {
      for await (const event of letIn(visiting)) {
        if (event.type === "ended" && event.outcome !== "second_call") await door.leave(event.callId);
        yield event;
      }
    },
  };
}
