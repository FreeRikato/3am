import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { createSarvamBrain } from "@/game/brain";
import { createSarvam } from "@/game/sarvam/client";
import { openPurse } from "@/game/sarvam/purse";
import { level1 } from "@/levels/level-1";
import { fillForm, keepFourHours, stateWith } from "../helpers";

const KEY = "pretend-key-123";
const input = { level: level1, state: stateWith(), heard: "Delete the old logs" };
const answer = (content: string) => Response.json({ choices: [{ message: { content } }] });

function brainThatGets(...responses: readonly (() => Response | Promise<Response>)[]) {
  const problems: string[] = [];
  const send = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
  for (const response of responses) send.mockImplementationOnce(async () => response());
  const purse = openPurse({ folder: mkdtempSync(join(tmpdir(), "purse-")) });
  const sarvam = createSarvam({ key: KEY, purse, fetch: send });
  const brain = createSarvamBrain({ sarvam, onProblem: (problem) => problems.push(problem) });
  return { brain, send, problems };
}

describe("engine", () => {
  test("the key goes in the header and nowhere else", async () => {
    const { brain, send } = brainThatGets(() => answer(JSON.stringify(fillForm(keepFourHours))));
    expect(await brain.understand(input)).toEqual(fillForm(keepFourHours));
    const [url, init] = send.mock.calls[0] ?? [];
    expect(url).toBe("https://api.sarvam.ai/v2/chat/completions");
    expect(new Headers(init?.headers).get("api-subscription-key")).toBe(KEY);
    expect(JSON.stringify(init?.body)).not.toContain(KEY);
    expect(JSON.parse(typeof init?.body === "string" ? init.body : "")).toMatchObject({
      model: "sarvam-105b-conversations",
      response_format: { type: "json_schema", json_schema: { strict: true, schema: { required: ["steps", "say"] } } },
    });
  });

  test("a bad answer is tried once more, then treated as unclear", async () => {
    const bad = ["not json", JSON.stringify({ steps: [{ do: "rm" }], say: "x" })] as const;
    const once = brainThatGets(() => answer(bad[0]), () => answer(JSON.stringify(fillForm({ do: "yes" }))));
    expect((await once.brain.understand(input)).steps).toEqual([{ do: "yes" }]);
    const twice = brainThatGets(() => answer(bad[0]), () => answer(bad[1]));
    expect((await twice.brain.understand(input)).steps).toEqual([{ do: "unclear" }]);
    expect(twice.send).toHaveBeenCalledTimes(2);
  });

  test("when only an order will do, a yes is not even possible", async () => {
    const { brain, send } = brainThatGets(() => answer(JSON.stringify(fillForm({ do: "restart" }))));
    expect((await brain.understand({ ...input, onlyOrders: true })).steps).toEqual([{ do: "restart" }]);
    const body = String(send.mock.calls[0]?.[1]?.body);
    expect(JSON.stringify(JSON.parse(body).response_format)).not.toContain('"yes"');
    expect(JSON.stringify(JSON.parse(body).response_format)).toContain('"restart"');
  });

  test("when Sarvam is down it is tried once more, then the player is told", async () => {
    const leak = `bad key ${KEY} secret-body`;
    const { brain, problems, send } = brainThatGets(
      () => new Response(leak, { status: 500 }),
      () => Promise.reject(new Error(leak)),
    );
    await expect(brain.understand(input)).rejects.toMatchObject({ kind: "down", message: "Sarvam did not answer" });
    expect(send).toHaveBeenCalledTimes(2);
    expect(problems).toEqual(["Sarvam did not answer", "Sarvam did not answer"]);
  });

  test("a refused key is not tried again", async () => {
    const { brain, send } = brainThatGets(() => new Response(KEY, { status: 403 }));
    await expect(brain.understand(input)).rejects.toMatchObject({ kind: "key" });
    expect(send).toHaveBeenCalledTimes(1);
  });

  test("an English line is its own subtitle", async () => {
    const { brain } = brainThatGets(() => answer(JSON.stringify({ text: "I can't say yet.", subtitle: "He can't say yet." })));
    const example = { text: "x", subtitle: "x" };
    expect((await brain.writeLine({ ...input, who: "selvam", example })).subtitle).toBe("I can't say yet.");
  });

  test("a failed line falls back to the level's own words", async () => {
    const example = { text: "Restarted.", subtitle: "Restarted." };
    const { brain } = brainThatGets(() => new Response("", { status: 500 }));
    expect(await brain.writeLine({ ...input, who: "selvam", example })).toEqual(example);
  });
});
