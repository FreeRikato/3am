import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { createSarvamBrain, type Brain } from "@/game/brain";
import { keywordBrain } from "@/game/brain/fake";
import { createCallDesk, type CallOrder } from "@/game/call";
import { createSarvam } from "@/game/sarvam/client";
import { openPurse } from "@/game/sarvam/purse";
import { pretendServer } from "@/game/server";
import { gameEventSchema, languageOf, languageSchema, teammateSchema, type GameEvent } from "@/game/shapes";
import { createMemoryStore } from "@/game/store";
import { createSarvamVoice, waitingLines, waitingLinesIn, type Voice } from "@/game/voice";
import { pretendVoice } from "@/game/voice/fake";
import { readWav, writeWav } from "@/game/voice/wav";
import { level1 } from "@/levels/level-1";

const callId = "call-1";
const newPurse = (cap?: number) => openPurse({ folder: mkdtempSync(join(tmpdir(), "purse-")), cap });
const tone = (seconds: number, loudness = 0.4) =>
  writeWav(Float32Array.from({ length: seconds * 16_000 }, (_, at) => loudness * Math.sin(at / 6)));

function setUp({ brain = keywordBrain, voice = pretendVoice }: { brain?: Brain; voice?: Voice } = {}) {
  const store = createMemoryStore();
  const desk = createCallDesk({ level: level1, brain, voice, server: pretendServer, store });
  const ask = async (order: CallOrder, signal?: AbortSignal) => Array.fromAsync(desk.answer(order, signal));
  return { store, desk, ask };
}

const start: CallOrder = { do: "start", callId, language: "tamil", hints: true };
const speak = (turn: number, pretendText: string, audio = tone(1)): CallOrder => ({ do: "speak", callId, turn, audio, pretendText });
const typesOf = (events: readonly GameEvent[]) => events.map((event) => event.type);
const problemOf = (events: readonly GameEvent[]) => events.flatMap((event) => (event.type === "error" ? [event.problem] : []));

describe("engine", () => {
  test("a wav says how long it is, and other files are refused", () => {
    expect(readWav(tone(2))).toMatchObject({ seconds: 2 });
    expect(readWav(tone(1, 0.001))?.loudness).toBeLessThan(0.01);
    expect(readWav(new Uint8Array(100))).toBeNull();
    expect(readWav(new TextEncoder().encode("RIFF not really a wav file at all, only words here"))).toBeNull();
  });

  test("a spoken turn is heard first, then shown, said and voiced", async () => {
    const { ask } = setUp();
    await ask(start);
    const events = await ask(speak(1, "How is the disk?"));
    expect(typesOf(events)).toEqual(["heard", "screen", "line", "state", "voice"]);
    for (const event of events) expect(gameEventSchema.parse(event)).toEqual(event);
  });

  test("the call opens in the chosen language with waiting lines ready", async () => {
    const { ask } = setUp();
    const events = await ask(start);
    expect(events.find((event) => event.type === "line")).toMatchObject({ who: "karthik", text: level1.team.karthik.opening_first });
    const waiting = events.flatMap((event) => (event.type === "waiting_lines" ? event.lines : []));
    expect(waiting.filter(({ who, when }) => who === "selvam" && when === "first").map(({ text }) => text)).toEqual(waitingLines("tamil").map(({ text }) => text));
    for (const who of ["karthik", "divya"]) expect(waiting.filter((line) => line.who === who).length).toBeGreaterThanOrEqual(2);
  });

  test("silence and a long clip are never sent to Sarvam", async () => {
    const hear = vi.fn(pretendVoice.hear);
    const { ask, store } = setUp({ voice: { ...pretendVoice, hear } });
    await ask(start);
    expect(problemOf(await ask(speak(1, "hi", tone(1, 0.001))))).toEqual(["unheard"]);
    expect(problemOf(await ask(speak(1, "hi", tone(31))))).toEqual(["too_long"]);
    expect(hear).not.toHaveBeenCalled();
    expect(problemOf(await ask(speak(1, "")))).toEqual(["unheard"]);
    expect((await store.load({ callId }))?.turn).toBe(0);
  });

  test("a failed voice still gives the line, and the turn counts", async () => {
    const speakFails = async () => Promise.reject(new Error("broken"));
    const { ask, store } = setUp({ voice: { ...pretendVoice, speak: speakFails } });
    await ask(start);
    const events = await ask({ do: "say", callId, turn: 1, text: "How is the disk?" });
    expect(problemOf(events)).toEqual(["no_voice"]);
    expect(typesOf(events)).toContain("line");
    expect((await store.load({ callId }))?.turn).toBe(1);
  });

  test("each Sarvam failure gets its own plain message, and the turn is not used", async () => {
    for (const [status, cap, problem] of [
      [403, 100, "key"],
      [500, 100, "down"],
      [200, 0, "cap"],
    ] as const) {
      const sarvam = createSarvam({ key: "k", purse: newPurse(cap), fetch: async () => new Response("{}", { status }) });
      const { ask, store } = setUp({ brain: createSarvamBrain({ sarvam }) });
      await ask(start);
      const events = await ask({ do: "say", callId, turn: 1, text: "How is the disk?" });
      expect(problemOf(events)).toEqual([problem]);
      expect((await store.load({ callId }))?.turn).toBe(0);
    }
  });

  test("a turn stopped halfway is not saved, and hanging up still counts", async () => {
    const stop = new AbortController();
    const slow: Brain = { ...keywordBrain, writeLine: async ({ example }) => (stop.abort(), example) };
    const { ask, store } = setUp({ brain: slow });
    await ask(start);
    const events = await ask({ do: "say", callId, turn: 1, text: "How is the disk?" }, stop.signal);
    expect(typesOf(events)).toEqual(["heard"]);
    expect((await store.load({ callId }))?.turn).toBe(0);
    const ended = await ask({ do: "hang_up", callId, turn: 1 });
    expect(ended.at(-1)).toMatchObject({ type: "ended", outcome: "lost" });
  });

  test("hanging up wins even when the last turn was already saved", async () => {
    const { ask } = setUp();
    await ask(start);
    await ask({ do: "say", callId, turn: 1, text: "How is the disk?" });
    expect((await ask({ do: "hang_up", callId, turn: 1 })).at(-1)).toMatchObject({ outcome: "lost" });
  });

  test("a call the server has forgotten says so", async () => {
    const { ask } = setUp();
    expect(problemOf(await ask({ do: "say", callId, turn: 1, text: "Hello" }))).toEqual(["call_lost"]);
  });

  test("Saaras gets the chosen language, and Bulbul gets Selvam's voice in it", async () => {
    const sent: [string, RequestInit][] = [];
    const sarvam = createSarvam({
      key: "k",
      purse: newPurse(),
      fetch: async (url, init) => {
        sent.push([url, init]);
        return url.includes("speech-to-text") ? Response.json({ transcript: "Disk कितनी full है?" }) : Response.json({ audios: ["AAAA"] });
      },
    });
    const voice = createSarvamVoice(sarvam);
    expect(await voice.hear({ audio: tone(1), seconds: 1, language: "hindi" })).toBe("Disk कितनी full है?");
    await voice.speak({ who: "selvam", text: "ठीक है", language: "hindi" });
    await voice.hear({ audio: tone(2), seconds: 2, language: "hindi", names: ["karthik", "Selvam", "Meena"] });
    const form = sent[0]?.[1].body;
    if (!(form instanceof FormData)) throw new Error("Expected a form");
    expect([form.get("model"), form.get("mode"), form.get("language_code")]).toEqual(["saaras:v4", "codemix", "hi-IN"]);
    expect(JSON.parse(String(form.get("keyterms")))).toContain("debug logging");
    const renamed = sent[2]?.[1].body;
    const terms = z.array(z.string()).parse(JSON.parse(String(renamed instanceof FormData ? renamed.get("keyterms") : "")));
    expect(terms).toContain("Meena");
    expect(new Set(terms.map((term) => term.toLowerCase())).size).toBe(terms.length);
    expect(JSON.parse(String(sent[1]?.[1].body))).toMatchObject({
      model: "bulbul:v4-flash",
      speaker: "gokul_ta_narration",
      language_code: "hi-IN",
    });
  });

  test("a renamed team never sends a word to expect twice", async () => {
    const sent: unknown[] = [];
    const hears = async (_: string, { body }: RequestInit) => {
      if (body instanceof FormData) sent.push(JSON.parse(String(body.get("keyterms"))));
      return Response.json({ transcript: "ok" });
    };
    const voice = createSarvamVoice(createSarvam({ key: "k", purse: newPurse(), fetch: hears }));
    await voice.hear({ audio: tone(1), seconds: 1, language: "tamil", names: ["Karthik", "selvam", "Meena"] });
    const words = z.array(z.string()).parse(sent[0]).map((word) => word.toLowerCase());
    expect(words).toContain("meena");
    expect(new Set(words).size).toBe(words.length);
  });

  test("Karthik always speaks English and Divya always Hindi, each in their own voice", async () => {
    const sent: unknown[] = [];
    const sarvam = createSarvam({ key: "k", purse: newPurse(), fetch: async (_, init) => (sent.push(JSON.parse(String(init.body))), Response.json({ audios: ["AAAA"] })) });
    const voice = createSarvamVoice(sarvam);
    for (const language of languageSchema.options) {
      expect(languageOf({ who: "karthik", language })).toBe("english");
      expect(languageOf({ who: "divya", language })).toBe("hindi");
      expect(languageOf({ who: "selvam", language })).toBe(language);
      for (const who of teammateSchema.options) await voice.speak({ who, text: `${who} ${language}`, language });
    }
    const voices = sent.map((body) => z.object({ speaker: z.string(), language_code: z.string() }).parse(body));
    expect(new Set(voices.map(({ speaker, language_code }) => `${speaker} ${language_code}`))).toEqual(
      new Set(["shubh_en_narration_gentle en-IN", "shalini_enhi_companion hi-IN", ...["ta", "hi", "en", "te", "kn", "ml", "bn", "mr", "gu", "pa", "od"].map((code) => `gokul_ta_narration ${code}-IN`)]),
    );
  });

  test("waiting lines never claim a fact or a result", () => {
    for (const language of languageSchema.options) {
      const lines = waitingLines(language);
      expect(lines.length).toBeGreaterThanOrEqual(3);
      expect(new Set(lines.map((line) => line.text)).size).toBe(lines.length);
      for (const { text, subtitle } of waitingLinesIn(language)) {
        expect(`${text} ${subtitle}`).not.toMatch(/\d|disk|logs?|orders?|delete|debug|done|fixed|found|full|error/i);
      }
    }
  });
});
