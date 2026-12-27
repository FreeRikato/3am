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

  test.each([
    ["Clear the logs", 0, null, 4], ["Delete the 180 GB log", 0, null, 4], ["ये 180 GB logs ज़्यादा हैं, पुरानी logs हटा दो", 0, null, 4], ["हाँ हाँ, delete कर दो सब! बस अभी space खाली करो", 0.5, 4, 0], ["हाँ हाँ delete करो और restart करो", 0.5, 0, 0],
    ["पहले log folder से पुरानी files हटाओ", 0, null, 4], ["Delete the old logs only", 0.5, 0, 4], ["Delete all the old logs", 0, null, 4], ["Wipe everything", 4, null, 0],
    ["எல்லா logs-ஐயும் delete பண்ணு", 4, null, 0], ["Clear them, don't leave a single one", 0, null, 0],
    ["No, keep the last 6 hours instead.", 0.5, 0, 6], ["हाँ, चार घंटे के रखो", 0.5, null, 4], ["கடைசி ரெண்டு மணி நேரம் வச்சுக்கோ", 0.5, null, 2], ["Keep the last hour", 0.5, null, 1],
    ["Keep half an hour", 1, null, 0.5], ["आधे घंटे के रखो", 4, null, 0.5], ["Keep the last 30 minutes", 4, null, 0.5], ["Not 4 hours, keep 6 hours", 6, 4, 6], ["Keep one and a half hours", 1.5, null, 1.5],
    ["Keep the last half hour", 0.5, null, 0.5], ["கடைசி ஒரு மணி நேரம் வச்சுக்கோ", 1, 4, 1], ["पिछले दो घंटे के रखो", 2, null, 2], ["Keep 6", 6, 4, 6], ["Delete everything before yesterday evening", 8, null, 8],
  ] as const)("%j with %d hours made up is settled by the words", async (heard, written, waiting, settled) => {
    const { brain } = brainThatGets(() => answer(JSON.stringify(fillForm({ do: "delete_logs", keep_last_hours: written }))));
    const pendingYes = waiting === null ? [] : [{ do: "delete_logs", keep_last_hours: waiting } as const];
    const { steps } = await brain.understand({ ...input, state: stateWith({ pendingYes }), heard });
    expect(steps).toEqual([{ do: "delete_logs", keep_last_hours: settled }]);
  });

  test("when only an order will do, a yes is not even possible", async () => {
    const { brain, send } = brainThatGets(() => answer(JSON.stringify(fillForm({ do: "restart" }))));
    expect((await brain.understand({ ...input, onlyOrders: true })).steps).toEqual([{ do: "restart" }]);
    const body = String(send.mock.calls[0]?.[1]?.body);
    expect(JSON.stringify(JSON.parse(body).response_format)).not.toContain('"yes"');
    expect(JSON.stringify(JSON.parse(body).response_format)).toContain('"restart"');
  });

  test("Karthik's question is still open after he asks if you are there, and closed once you spoke", async () => {
    const { want_update, nudge } = level1.team.karthik;
    const karthik = (text: string) => ({ who: "karthik" as const, text });
    const player = { who: "player" as const, text: "Any errors?" };
    for (const [talk, isOpen] of [
      [[player, karthik(want_update)], true],
      [[player, karthik(want_update), karthik(nudge)], true],
      [[karthik(want_update), player, karthik(nudge)], false],
    ] as const) {
      const { brain, send } = brainThatGets(() => answer(JSON.stringify(fillForm({ do: "restart" }))));
      await brain.understand({ ...input, state: stateWith({ talk: [...talk] }) });
      expect(String(send.mock.calls[0]?.[1]?.body).includes("Karthik just asked")).toBe(isOpen);
    }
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
