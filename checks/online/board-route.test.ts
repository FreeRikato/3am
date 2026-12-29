import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { standingSchema } from "@/game/online/standing";
import { gameEventSchema } from "@/game/shapes";
import { startPretendRedis } from "./pretend-redis";

const HOST = "3am.example";
const START = { do: "start", language: "english", hints: true };
const FIX = "Turn off debug logging, then clear the logs";
const A_LEVEL_1_NIGHT = "2026-12-30T12:00:00+05:30";
const database = await startPretendRedis();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(A_LEVEL_1_NIGHT) });
  database.clear();
  vi.resetModules();
  vi.stubGlobal("localGame", undefined);
  vi.stubEnv("KV_REST_API_URL", database.url);
  vi.stubEnv("KV_REST_API_TOKEN", database.token);
  vi.stubEnv("PUBLIC_HOST", HOST);
  vi.stubEnv("PRETEND_SARVAM", "1");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function openBrowser(host = HOST) {
  const { POST: turn } = await import("@/app/api/turn/route");
  const { POST: board } = await import("@/app/api/board/route");
  let cookie = "";
  const post = async (path: "turn" | "board", data: object, headers: Record<string, string> = {}) => {
    const all = { host, origin: `https://${host}`, "content-type": "application/json", cookie, ...headers };
    const response = await (path === "turn" ? turn : board)(new Request(`https://${host}/api/${path}`, { method: "POST", headers: all, body: JSON.stringify(data) }));
    cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return response;
  };
  const play = async (data: object) => (await (await post("turn", data)).text()).split("\n").filter(Boolean).map((line) => gameEventSchema.parse(JSON.parse(line)));
  const win = async (free = false) => {
    const callId = (await play(START))[0]?.callId ?? "";
    await play({ do: "say", callId, turn: 1, text: FIX, free });
    const ended = (await play({ do: "say", callId, turn: 2, text: "yes" })).find((event) => event.type === "ended");
    return { callId, points: ended?.points ?? 0 };
  };
  return { post, play, win };
}

describe("engine", () => {
  test("a win goes on the board with the points from the server, and its link shows them", async () => {
    const asha = await openBrowser();
    const { callId, points } = await asha.win();
    expect(points).toBeGreaterThan(67_000);
    const entered = await asha.post("board", { callId, nickname: "Asha" });
    expect(entered.status).toBe(200);
    const { level, tonight, streak, beat } = standingSchema.parse(await entered.json());
    expect(level.top).toEqual([{ place: 1, nickname: "Asha", points, isYou: true }]);
    expect(tonight).toEqual(level);
    expect(streak).toBe(1);
    const friend = await openBrowser();
    expect(await (await friend.post("board", { beat })).json()).toEqual({ challenge: { nickname: "Asha", points, levelId: "level-1" } });
    expect(await (await friend.post("board", { beat: "nothing" })).json()).toEqual({ challenge: null });
    expect((await asha.post("board", { callId, nickname: "Asha" })).status).toBe(409);
  });

  test("a score sent from the browser is refused", async () => {
    const { post, win } = await openBrowser();
    const { callId } = await win();
    for (const extra of [{ points: 99_999 }, { stars: 3 }, { levelId: "level-1" }]) {
      expect((await post("board", { callId, nickname: "Asha", ...extra })).status).toBe(400);
    }
    const { level } = standingSchema.parse(await (await post("board", { callId })).json());
    expect(level.top).toEqual([]);
  });

  test("a rewound call, another visitor's call, a call going on and a free typed call are refused", async () => {
    const asha = await openBrowser();
    const ravi = await openBrowser();
    const say = async (browser: typeof asha, callId: string) => {
      const response = await browser.post("board", { callId, nickname: "Asha" });
      return [response.status, z.object({ message: z.string() }).parse(await response.json()).message];
    };
    const { callId } = await asha.win();
    expect(await say(ravi, callId)).toEqual([409, "That call is not yours."]);
    const rewound = (await asha.play({ do: "rewind", from: { callId, turn: 2 } }))[0]?.callId ?? "";
    expect(await say(asha, rewound)).toEqual([409, "Finish the call first."]);
    await asha.play({ do: "say", callId: rewound, turn: 2, text: "yes" });
    expect(await say(asha, rewound)).toEqual([409, "You used Rewind, so this score is just for you."]);
    expect(await say(asha, (await asha.win(true)).callId)).toEqual([409, "A free typed call does not go on the board."]);
    const started = (await ravi.play(START))[0]?.callId ?? "";
    await asha.play({ do: "say", callId: started, turn: 1, text: FIX });
    await asha.play({ do: "say", callId: started, turn: 2, text: "yes" });
    expect(await say(ravi, started)).toEqual([409, "A free typed call does not go on the board."]);
  });

  test("only the game's own page can use the board", async () => {
    const { post } = await openBrowser();
    const strangers: Record<string, string>[] = [{ host: "localhost:3000" }, { origin: "https://bad.example" }, { origin: "" }, { "content-type": "text/plain" }];
    for (const headers of strangers) expect((await post("board", { tonight: true }, headers)).status, JSON.stringify(headers)).toBe(403);
    expect(await (await post("board", { tonight: true })).json()).toEqual({ levelId: "level-1", streak: 0 });
  });

  test("on this machine the board lives in memory, and refuses a free typed call too", async () => {
    vi.stubEnv("KV_REST_API_URL", undefined);
    const { post, win } = await openBrowser("localhost:3000");
    const { callId, points } = await win();
    const entered = await post("board", { callId, nickname: "Asha" });
    expect(standingSchema.parse(await entered.json()).level.top).toMatchObject([{ nickname: "Asha", points }]);
    expect((await post("board", { callId: (await win(true)).callId, nickname: "Asha" })).status).toBe(409);
    expect((await (await openBrowser()).post("board", { tonight: true })).status).toBe(403);
    expect(database.everything()).toBe("[]");
  });
});
