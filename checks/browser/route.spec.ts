import { networkInterfaces } from "node:os";
import { expect, test } from "@playwright/test";

test.describe("engine", () => {
  test("a call can be played through the server route", async ({ request }) => {
    const send = async (data: object) => {
      const response = await request.post("/api/turn", { data });
      expect(response.status()).toBe(200);
      return (await response.text()).split("\n").filter(Boolean).map((line) => JSON.parse(line));
    };
    const started = await send({ do: "start", language: "tamil", hints: true });
    const { callId } = started[0];
    await send({ do: "say", callId, turn: 1, text: "Turn off debug logging, then clear the logs" });
    const ended = await send({ do: "say", callId, turn: 2, text: "yes" });
    expect(ended.find((event) => event.type === "ended")).toMatchObject({ outcome: "won", callId, turn: 2 });
    expect(ended.slice(-3).map(({ type }) => type)).toEqual(["voice", "line", "voice"]);
    expect(await send({ do: "say", callId, turn: 2, text: "yes" })).toEqual([]);
  });

  test("going back through the route starts a new call, and the old one stays ended", async ({ request }) => {
    const send = async (data: object) => {
      const response = await request.post("/api/turn", { data });
      expect(response.status()).toBe(200);
      return (await response.text()).split("\n").filter(Boolean).map((line) => JSON.parse(line));
    };
    const [{ callId }] = await send({ do: "start", language: "tamil", hints: true });
    await send({ do: "say", callId, turn: 1, text: "Any errors?" });
    await send({ do: "hang_up", callId, turn: 2 });
    const [state] = await send({ do: "rewind", from: { callId, turn: 2 } });
    expect(state).toMatchObject({ type: "state", state: { turn: 1, outcome: null, rewoundFrom: { callId, turn: 2 } } });
    expect(state.callId).not.toBe(callId);
    expect(await send({ do: "say", callId, turn: 3, text: "Any errors?" })).toEqual([]);
    const missing = await send({ do: "rewind", from: { callId, turn: 9 } });
    expect(missing).toMatchObject([{ type: "error", problem: "no_save" }]);
    const cheat = { do: "rewind", from: { callId, turn: 2 }, callId, rewoundFrom: null };
    expect((await request.post("/api/turn", { data: cheat })).status()).toBe(400);
  });

  test("the route refuses bad input and other hosts", async ({ request }) => {
    expect((await request.post("/api/turn", { data: { do: "win" } })).status()).toBe(400);
    const other = await request.post("/api/turn", { data: { do: "start", language: "english", hints: true }, headers: { host: "example.com" } });
    expect(other.status()).toBe(403);
  });

  test("the server answers on this machine only", async ({ baseURL }) => {
    const { port } = new URL(baseURL ?? "");
    const onTheNetwork = Object.values(networkInterfaces()).flatMap((all) => all ?? []).filter((one) => one.family === "IPv4" && !one.internal);
    for (const host of ["[::1]", ...onTheNetwork.map((one) => one.address)]) {
      const reached = await fetch(`http://${host}:${port}`, { signal: AbortSignal.timeout(2000) }).then(() => true, () => false);
      expect(reached, host).toBe(false);
    }
    expect((await fetch(`http://127.0.0.1:${port}`)).status).toBe(200);
  });
});
