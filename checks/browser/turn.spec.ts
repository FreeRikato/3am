import { expect, test } from "@playwright/test";

test.describe("engine", () => {
  test("a call can be played through the server route", async ({ request }) => {
    const send = async (data: object) => {
      const response = await request.post("/api/turn", { data });
      expect(response.status()).toBe(200);
      return (await response.json()).events;
    };
    const started = await send({ do: "start", language: "tamil" });
    const { callId } = started[0];
    await send({ do: "say", callId, turn: 1, text: "Turn off debug logging, then clear the logs" });
    const ended = await send({ do: "say", callId, turn: 2, text: "yes" });
    expect(ended.at(-1)).toMatchObject({ type: "ended", outcome: "won", callId, turn: 2 });
    expect(await send({ do: "say", callId, turn: 2, text: "yes" })).toEqual([]);
  });

  test("the route refuses bad input and other hosts", async ({ request }) => {
    expect((await request.post("/api/turn", { data: { do: "win" } })).status()).toBe(400);
    const other = await request.post("/api/turn", { data: { do: "start", language: "english" }, headers: { host: "example.com" } });
    expect(other.status()).toBe(403);
  });
});
