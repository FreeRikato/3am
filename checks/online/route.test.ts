import { createServer } from "node:http";
import { existsSync, mkdtempSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CALLS_PER_PERSON, RUPEES_PER_DAY } from "@/game/online/limits";
import { gameEventSchema } from "@/game/shapes";
import { startPretendRedis } from "./pretend-redis";

const KEY = "pretend-sarvam-key";
const HOST = "3am.example";
const START = { do: "start", language: "english", hints: true };
const database = await startPretendRedis();
let home = "";
let sentToSarvam: string[] = [];
const sarvam = createServer((request, response) => {
  sentToSarvam.push(request.url ?? "");
  request.resume();
  if (request.url === "/speech-to-text") return void response.end(JSON.stringify({ transcript: "How full is the disk?" }));
  response.writeHead(500).end(KEY);
});
await new Promise<void>((done) => sarvam.listen(0, "127.0.0.1", done));
sarvam.unref();

beforeEach(() => {
  database.clear();
  sentToSarvam = [];
  home = mkdtempSync(join(tmpdir(), "home-"));
  vi.stubEnv("HOME", home);
  vi.stubEnv("UPSTASH_REDIS_REST_URL", database.url);
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", database.token);
  vi.stubEnv("PUBLIC_HOST", HOST);
  vi.stubEnv("SARVAM_API_KEY", KEY);
  vi.stubEnv("SARVAM_BASE_URL", `http://127.0.0.1:${(sarvam.address() as AddressInfo).port}`);
  vi.stubEnv("PRETEND_SARVAM", "1");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function openBrowser() {
  vi.resetModules();
  const { POST } = await import("@/app/api/turn/route");
  let cookie = "";
  const post = async (body: BodyInit, { headers = {}, where = "" }: { headers?: Record<string, string>; where?: string } = {}) => {
    const all = { host: HOST, origin: `https://${HOST}`, "content-type": "application/json", cookie, ...headers };
    const response = await POST(new Request(`https://${HOST}/api/turn${where}`, { method: "POST", headers: all, body }));
    cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return response;
  };
  const send = async (data: object) => {
    const response = await post(JSON.stringify(data));
    const text = await response.text();
    return text.split("\n").filter(Boolean).map((line) => gameEventSchema.parse(JSON.parse(line)));
  };
  return { post, send, useCookie: (other: string) => (cookie = other), cookie: () => cookie };
}

const problemsIn = (events: Awaited<ReturnType<Awaited<ReturnType<typeof openBrowser>>["send"]>>) =>
  events.flatMap((event) => (event.type === "error" ? [event.problem] : []));

const loudWav = () => {
  const samples = 16_000;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + samples * 2, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16_000, 24);
  wav.writeUInt32LE(32_000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(samples * 2, 40);
  for (let index = 0; index < samples; index += 1) wav.writeInt16LE(Math.round(8000 * Math.sin(index / 5)), 44 + index * 2);
  return new Uint8Array(wav);
};

describe("engine", () => {
  test("a stranger plays a whole call, and it survives a restart in the middle", async () => {
    const before = await openBrowser();
    const [started] = await before.send(START);
    const callId = started?.callId;
    await before.send({ do: "say", callId, turn: 1, text: "Turn off debug logging, then clear the logs" });
    const after = await openBrowser();
    after.useCookie(before.cookie());
    const ended = await after.send({ do: "say", callId, turn: 2, text: "yes" });
    expect(ended.find((event) => event.type === "ended")).toMatchObject({ outcome: "won", turn: 2 });
    const [state] = await after.send({ do: "rewind", from: { callId, turn: 2 } });
    expect(state).toMatchObject({ type: "state", state: { turn: 1, outcome: null } });
  });

  test("the sixth call says so kindly and can still be played by typing", async () => {
    const { send } = await openBrowser();
    for (let call = 1; call <= CALLS_PER_PERSON; call += 1) {
      const events = await send(START);
      expect(problemsIn(events)).toEqual([]);
      await send({ do: "hang_up", callId: events[0]?.callId, turn: 1 });
    }
    const sixth = await send(START);
    expect(problemsIn(sixth)).toEqual(["no_calls"]);
    expect(sixth.some((event) => event.type === "line")).toBe(true);
    const typed = await send({ do: "say", callId: sixth[0]?.callId, turn: 1, text: "How full is the disk?", free: true });
    expect(typed.some((event) => event.type === "screen")).toBe(true);
  });

  test("only the game's own page can use the route", async () => {
    const { post } = await openBrowser();
    const body = JSON.stringify(START);
    const strangers: Record<string, string>[] = [{ host: "localhost:3000" }, { origin: "https://bad.example" }, { origin: "null" }, { origin: "" }, { host: "bad.example", origin: "https://bad.example" }];
    for (const headers of strangers) {
      expect((await post(body, { headers })).status, JSON.stringify(headers)).toBe(403);
    }
    expect((await post(body)).status).toBe(200);
  });

  test("without the database settings, only this machine gets in", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", undefined);
    const { post } = await openBrowser();
    expect((await post(JSON.stringify(START))).status).toBe(403);
  });

  test("half the settings stop the server from starting", async () => {
    vi.stubEnv("PUBLIC_HOST", undefined);
    await expect(openBrowser()).rejects.toThrow();
  });

  test("a recording is heard but never kept, and the key shows up nowhere", async () => {
    vi.stubEnv("PRETEND_SARVAM", undefined);
    const logged = [vi.spyOn(console, "warn"), vi.spyOn(console, "error"), vi.spyOn(console, "log")].map((spy) => spy.mockImplementation(() => undefined));
    const { post, send } = await openBrowser();
    const started = await send(START);
    const speak = async () => {
      const wav = loudWav();
      const response = await post(wav, { headers: { "content-type": "audio/wav", "content-length": String(wav.byteLength) }, where: `?callId=${started[0]?.callId}&turn=1` });
      return `${JSON.stringify([...response.headers])}${await response.text()}`;
    };
    const answers = [await speak(), await speak()];
    expect(answers[0]).toContain("How full is the disk?");
    expect(sentToSarvam.filter((path) => path === "/speech-to-text")).toHaveLength(2);
    expect(existsSync(join(home, ".3am"))).toBe(false);
    const shown = [answers, started, database.everything(), logged.map((spy) => spy.mock.calls)];
    expect(JSON.stringify(shown)).not.toContain(KEY);
    expect(JSON.stringify(shown)).not.toContain(database.token);
  });

  test("calls without a pass never reach Sarvam", async () => {
    vi.stubEnv("PRETEND_SARVAM", undefined);
    const mine = await openBrowser();
    const callId = (await mine.send(START))[0]?.callId;
    sentToSarvam = [];
    mine.useCookie("visitor=6f1f1c1e-6f0f-4a52-9a83-1d8e6f0c9a11");
    await mine.send({ do: "say", callId, turn: 1, text: "How full is the disk?" });
    expect(sentToSarvam).toEqual([]);
  });

  test("when the day's money is gone, nobody reaches Sarvam", async () => {
    vi.stubEnv("PRETEND_SARVAM", undefined);
    const { send } = await openBrowser();
    const { createSharedPurse } = await import("@/game/online/purse");
    const { openRedis } = await import("@/game/online/redis");
    await createSharedPurse({ redis: openRedis(database) }).reserve("speak", RUPEES_PER_DAY);
    expect(problemsIn(await send(START))).toEqual(["day_over"]);
    expect(sentToSarvam).toEqual([]);
  });
});
