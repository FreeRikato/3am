import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { createSarvam, SarvamProblem } from "@/game/sarvam/client";
import { costOfHearing, costOfSpeaking, costOfThinking, openPurse } from "@/game/sarvam/purse";

const KEY = "pretend-key-123";
const newPurse = (cap?: number) => openPurse({ folder: mkdtempSync(join(tmpdir(), "purse-")), cap });
const chat = (usage?: object) => Response.json({ choices: [{ message: { content: "{}" } }], ...(usage ? { usage } : {}) });
const messages = [{ role: "user", content: "Hello" }] as const;

describe("engine", () => {
  test("prices are never below Sarvam's own, with tax", () => {
    expect(costOfHearing(60)).toBeCloseTo(0.6);
    expect(costOfHearing(1.2)).toBeCloseTo(0.02);
    expect(costOfSpeaking("a".repeat(1000), "bulbul:v4-flash")).toBeGreaterThanOrEqual(2 * 1.18);
    expect(costOfSpeaking("a".repeat(1000), "bulbul:v3")).toBeGreaterThanOrEqual(3 * 1.18);
    expect(costOfThinking({ promptTokens: 1_000_000, completionTokens: 0 })).toBeGreaterThanOrEqual(10 * 1.18);
    expect(costOfThinking({ promptTokens: 0, completionTokens: 1_000_000 })).toBeGreaterThanOrEqual(25 * 1.18);
  });

  test("two copies of the app share one purse", () => {
    const folder = mkdtempSync(join(tmpdir(), "purse-"));
    openPurse({ folder }).reserve("hear", 3).settle(2);
    expect(openPurse({ folder }).spent()).toMatchObject({ hear: 2, total: 2 });
  });

  test("a request that would pass the cap is stopped before it is sent", async () => {
    const send = vi.fn(async () => chat());
    const purse = newPurse(1);
    purse.reserve("speak", 0.9999).settle(0.9999);
    const sarvam = createSarvam({ key: KEY, purse, fetch: send });
    await expect(sarvam.chat({ messages, temperature: 0, maxTokens: 400 })).rejects.toMatchObject({ kind: "cap" });
    expect(send).not.toHaveBeenCalled();
    expect(purse.spent().total).toBeCloseTo(0.9999);
  });

  test("the tokens Sarvam reports replace the estimate", async () => {
    const purse = newPurse();
    const sarvam = createSarvam({ key: KEY, purse, fetch: async () => chat({ prompt_tokens: 1000, completion_tokens: 100 }) });
    await sarvam.chat({ messages, temperature: 0, maxTokens: 400 });
    expect(purse.spent().think).toBeCloseTo(costOfThinking({ promptTokens: 1000, completionTokens: 100 }));
  });

  test("no answer in time keeps the full estimate, a refusal costs nothing", async () => {
    const lost = newPurse();
    const silent = createSarvam({ key: KEY, purse: lost, fetch: () => Promise.reject(new Error(KEY)) });
    await expect(silent.chat({ messages, temperature: 0, maxTokens: 400 })).rejects.toMatchObject({ kind: "down" });
    expect(lost.spent().think).toBeGreaterThan(0);
    const free = newPurse();
    const refused = createSarvam({ key: KEY, purse: free, fetch: async () => new Response(KEY, { status: 403 }) });
    await expect(refused.chat({ messages, temperature: 0, maxTokens: 400 })).rejects.toMatchObject({ kind: "key" });
    expect(free.spent().total).toBe(0);
  });

  test("a request that never left this machine costs nothing and is tried once more", async () => {
    const neverSent = () => Promise.reject(Object.assign(new TypeError("fetch failed"), { cause: { code: "EADDRNOTAVAIL" } }));
    const recovers = newPurse();
    const send = vi.fn(async () => Response.json({ transcript: "Disk full" })).mockImplementationOnce(neverSent);
    const clip = { audio: new Uint8Array([1]), seconds: 5, language: "ta-IN" };
    expect(await createSarvam({ key: KEY, purse: recovers, fetch: send }).hear(clip)).toBe("Disk full");
    expect(recovers.spent().hear).toBeCloseTo(costOfHearing(5));
    const stuck = newPurse();
    const never = vi.fn(neverSent);
    await expect(createSarvam({ key: KEY, purse: stuck, fetch: never }).hear(clip)).rejects.toMatchObject({ kind: "down" });
    expect(never).toHaveBeenCalledTimes(2);
    expect(stuck.spent().total).toBe(0);
  });

  test("a problem never shows the key", async () => {
    const sarvam = createSarvam({ key: KEY, purse: newPurse(), fetch: async () => new Response(KEY, { status: 500 }) });
    const problem = await sarvam.chat({ messages, temperature: 0, maxTokens: 10 }).catch((error: unknown) => error);
    if (!(problem instanceof SarvamProblem)) throw new Error("Expected a SarvamProblem");
    expect(JSON.stringify([problem.message, problem.stack, problem.cause])).not.toContain(KEY);
  });

  test("the same line and the same clip are paid for once", async () => {
    const purse = newPurse();
    const send = vi.fn(async (url: string) =>
      url.includes("text-to-speech") ? Response.json({ audios: ["AAAA"] }) : Response.json({ transcript: "Disk full" }),
    );
    const sarvam = createSarvam({ key: KEY, purse, fetch: send });
    const line = { text: "Disk full", language: "ta-IN", voiceId: "gokul_ta_narration" };
    const clip = { audio: new Uint8Array([1, 2, 3]), seconds: 2, language: "ta-IN" };
    for (let time = 0; time < 2; time += 1) {
      expect(await sarvam.speak(line)).toEqual({ audio: "AAAA", mimeType: "audio/mpeg" });
      expect(await sarvam.hear(clip)).toBe("Disk full");
    }
    expect(send).toHaveBeenCalledTimes(2);
    await sarvam.speak({ ...line, language: "hi-IN" });
    expect(send).toHaveBeenCalledTimes(3);
  });

  test("nothing in the code talks to Sarvam except through the purse", () => {
    for (const path of ["demo/server.mjs", "src/game/sarvam/client.ts"]) {
      expect(readFileSync(path, "utf8")).toContain("purse");
    }
    const brain = readFileSync("src/game/brain/sarvam.ts", "utf8");
    expect(brain).not.toMatch(/fetch|api\.sarvam/);
  });
});
