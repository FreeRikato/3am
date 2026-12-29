import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

const TOKEN = "pretend-database-token";
type Entry = string | Map<string, string>;

export async function startPretendRedis() {
  const entries = new Map<string, Entry>();
  const mapAt = (key: string, isNew = false): Map<string, string> => {
    const entry = entries.get(key);
    if (entry instanceof Map) return entry;
    const fresh = new Map<string, string>();
    if (isNew) entries.set(key, fresh);
    return fresh;
  };
  const addTo = (key: string, by: number): number => {
    const sum = Number(entries.get(key) ?? 0) + by;
    entries.set(key, String(sum));
    return sum;
  };

  function answer([name, key = "", ...rest]: readonly string[]): unknown {
    const [first = "", second = ""] = rest;
    switch (name) {
      case "GET":
        return entries.get(key) ?? null;
      case "SET":
        if (rest.includes("NX") && entries.has(key)) return null;
        entries.set(key, first);
        return "OK";
      case "DEL":
        return entries.delete(key) ? 1 : 0;
      case "INCR":
        return addTo(key, 1);
      case "INCRBY":
        return addTo(key, Number(first));
      case "EXPIRE":
        return entries.has(key) ? 1 : 0;
      case "HKEYS":
        return [...mapAt(key).keys()];
      case "HGET":
        return mapAt(key).get(first) ?? null;
      case "HSET":
        mapAt(key, true).set(first, second);
        return 1;
      case "HMGET":
        return rest.map((field) => mapAt(key).get(field) ?? null);
      case "HGETALL":
        return [...mapAt(key)].flat();
      case "HSETNX":
        if (mapAt(key).has(first)) return 0;
        mapAt(key, true).set(first, second);
        return 1;
      case "ZADD": {
        if (first === "GT") {
          const [, score = "", member = ""] = rest;
          if (Number(mapAt(key).get(member) ?? -Infinity) < Number(score)) mapAt(key, true).set(member, score);
          return 0;
        }
        const isNew = !mapAt(key).has(second);
        mapAt(key, true).set(second, first);
        return isNew ? 1 : 0;
      }
      case "ZSCORE":
        return mapAt(key).get(first) ?? null;
      case "ZCOUNT":
        return [...mapAt(key).values()].filter((score) => Number(score) > Number(first.slice(1))).length;
      case "ZREVRANGE":
        return [...mapAt(key)].toSorted(([one, a], [other, b]) => Number(b) - Number(a) || (one < other ? 1 : -1)).slice(Number(first), Number(second) + 1).flat();
      case "ZCARD":
        return mapAt(key).size;
      case "ZREM":
        return mapAt(key).delete(first) ? 1 : 0;
      case "ZREMRANGEBYSCORE": {
        const old = [...mapAt(key)].filter(([, score]) => Number(score) >= Number(first) && Number(score) <= Number(second));
        for (const [member] of old) mapAt(key).delete(member);
        return old.length;
      }
      default:
        throw new Error(`The pretend database does not know ${name}`);
    }
  }

  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    if (request.headers.authorization !== `Bearer ${TOKEN}` || request.url !== "/multi-exec") return void response.writeHead(401).end();
    const commands: (string | number)[][] = JSON.parse(body);
    response.end(JSON.stringify(commands.map((command) => ({ result: answer(command.map(String)) }))));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  server.unref();
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    token: TOKEN,
    clear: () => entries.clear(),
    everything: () => JSON.stringify([...entries].map(([key, entry]) => [key, entry instanceof Map ? [...entry] : entry])),
  };
}
