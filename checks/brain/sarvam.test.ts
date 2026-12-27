import { describe, expect, test, vi } from "vitest";
import { createSarvamBrain } from "@/game/brain";
import { level1 } from "@/levels/level-1";
import { fillForm, keepFourHours, stateWith } from "../helpers";

const KEY = "pretend-key-123";
const input = { level: level1, state: stateWith(), heard: "Delete the old logs" };
const answer = (content: string) => Response.json({ choices: [{ message: { content } }] });

function brainThatGets(...responses: readonly (() => Response | Promise<Response>)[]) {
  const problems: string[] = [];
  const send = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
  for (const response of responses) send.mockImplementationOnce(async () => response());
  const brain = createSarvamBrain({ key: KEY, fetch: send, onProblem: (problem) => problems.push(problem) });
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

  test("a failure never shows the key or what Sarvam sent back", async () => {
    const leak = `bad key ${KEY} secret-body`;
    const { brain, problems } = brainThatGets(
      () => new Response(leak, { status: 403 }),
      () => Promise.reject(new Error(leak)),
    );
    expect((await brain.understand(input)).steps).toEqual([{ do: "unclear" }]);
    expect(problems).toEqual(["Sarvam answered 403", "Sarvam did not answer in time"]);
  });

  test("a failed line falls back to the level's own words", async () => {
    const example = { text: "Restarted.", subtitle: "Restarted." };
    const { brain } = brainThatGets(() => new Response("", { status: 500 }));
    expect(await brain.writeLine({ ...input, who: "selvam", example })).toEqual(example);
  });
});
