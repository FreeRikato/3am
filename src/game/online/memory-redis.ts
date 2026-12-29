import "server-only";
import type { Command, Redis } from "./redis";

export function createMemoryRedis(): Redis {
  const texts = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const sorted = new Map<string, Map<string, number>>();

  function open<Value>(all: Map<string, Map<string, Value>>, key: string): Map<string, Value> {
    const found = all.get(key) ?? new Map<string, Value>();
    all.set(key, found);
    return found;
  }

  function answer([name, ...args]: Command): unknown {
    const [key = "", first = "", second = "", third = ""] = args.map(String);
    switch (name) {
      case "GET":
        return texts.get(key) ?? null;
      case "SET":
        if (second === "NX" && texts.has(key)) return null;
        texts.set(key, first);
        return "OK";
      case "DEL":
        return texts.delete(key) ? 1 : 0;
      case "EXPIRE":
        return 1;
      case "HSET":
        open(hashes, key).set(first, second);
        return 1;
      case "HMGET":
        return args.slice(1).map((field) => open(hashes, key).get(String(field)) ?? null);
      case "ZADD": {
        const board = open(sorted, key);
        board.set(third, Math.max(board.get(third) ?? 0, Number(second)));
        return 0;
      }
      case "ZSCORE":
        return open(sorted, key).get(first) ?? null;
      case "ZCOUNT":
        return [...open(sorted, key).values()].filter((score) => score > Number(first.slice(1))).length;
      case "ZREVRANGE":
        return [...open(sorted, key)].toSorted(([one, a], [other, b]) => b - a || (one < other ? 1 : -1)).slice(0, Number(second) + 1).flat();
      default:
        throw new Error(`The board on this machine does not know ${name}`);
    }
  }

  return { run: async (...commands) => commands.map(answer) };
}
