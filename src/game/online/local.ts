import "server-only";
import { createMemoryStore, type Store } from "@/game/store";
import { createMemoryRedis } from "./memory-redis";
import type { Redis } from "./redis";

type Local = { readonly store: Store; readonly redis: Redis };
declare global {
  var localGame: Local | undefined;
}

export function openLocal(): Local {
  globalThis.localGame ??= { store: createMemoryStore(), redis: createMemoryRedis() };
  return globalThis.localGame;
}

export const isLocal = (request: Request): boolean => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.headers.get("host") ?? "");
