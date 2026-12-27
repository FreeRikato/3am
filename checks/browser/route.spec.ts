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
    expect(ended.at(-2)).toMatchObject({ type: "ended", outcome: "won", callId, turn: 2 });
    expect(await send({ do: "say", callId, turn: 2, text: "yes" })).toEqual([]);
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
