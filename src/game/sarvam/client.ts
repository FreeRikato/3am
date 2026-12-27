import "server-only";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { CapReachedError, costOfHearing, costOfSpeaking, costOfThinking, type Kind, type Purse, type VoiceModel } from "./purse";

const SARVAM = "https://api.sarvam.ai";
const CHAT_MODEL = "sarvam-105b-conversations";
const HEARING_MODEL = "saaras:v4";
const VOICE_MODEL: VoiceModel = "bulbul:v4-flash";
const TIMEOUT_MS = 10_000;
const PAUSE_BEFORE_RETRY_MS = 400;
const NEVER_SENT = new Set(["EADDRNOTAVAIL", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "ENETUNREACH", "EHOSTUNREACH"]);
const causeSchema = z.object({ cause: z.object({ code: z.string() }) });
const KEYTERMS = ["Karthik", "Selvam", "Divya", "client", "customers", "disk", "logs", "debug logging", "release", "restart", "server", "orders", "delete", "GB"];

type ProblemKind = "cap" | "key" | "down" | "answer";
const PROBLEMS: Record<ProblemKind, string> = {
  cap: "The Sarvam limit is used up",
  key: "Sarvam did not accept the key",
  down: "Sarvam did not answer",
  answer: "Sarvam sent an answer we could not use",
};

export class SarvamProblem extends Error {
  override readonly name = "SarvamProblem";
  readonly kind: ProblemKind;
  constructor(kind: ProblemKind) {
    super(PROBLEMS[kind]);
    this.kind = kind;
  }
}

class NeverSentError extends Error {
  override readonly name = "NeverSentError";
}

function wasNeverSent(error: unknown): boolean {
  const known = causeSchema.safeParse(error);
  return known.success && NEVER_SENT.has(known.data.cause.code);
}

type Send = (url: string, init: RequestInit) => Promise<Response>;

export type SarvamOptions = {
  readonly key: string;
  readonly purse: Purse;
  readonly baseUrl?: string;
  readonly fetch?: Send;
  readonly paceMs?: number;
  readonly onFailure?: (what: string) => void;
  readonly onLatency?: (kind: Kind, milliseconds: number) => void;
};

type Cancel = { readonly signal?: AbortSignal };
export type ChatInput = Cancel & {
  readonly messages: readonly { readonly role: "system" | "user"; readonly content: string }[];
  readonly temperature: number;
  readonly maxTokens: number;
  readonly schema?: { readonly name: string; readonly schema: object };
};
export type Clip = Cancel & { readonly audio: Uint8Array<ArrayBuffer>; readonly seconds: number; readonly language: string };
export type Line = Cancel & { readonly text: string; readonly language: string; readonly voiceId: string; readonly pace?: number; readonly model?: VoiceModel };
export type Sound = { readonly audio: string; readonly mimeType: string };

const chatAnswer = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }).optional(),
});
const heardAnswer = z.object({ transcript: z.string().nullable() });
const spokenAnswer = z.object({ audios: z.array(z.string().min(1)).min(1) });

type Request<T> = Cancel & {
  readonly kind: Kind;
  readonly path: string;
  readonly body: string | FormData;
  readonly estimate: number;
  readonly answer: z.ZodType<T>;
  readonly cost?: (answer: T) => number;
};

const hashOf = (...parts: readonly (string | Uint8Array)[]): string => {
  const hash = createHash("sha256");
  for (const part of parts) hash.update(part).update("\0");
  return hash.digest("hex");
};

const mayTakeTokens = (text: string): number => Math.ceil(Buffer.byteLength(text) / 2.5);

export function createSarvam({ key, purse, baseUrl = SARVAM, fetch: send = fetch, paceMs = 0, onLatency, onFailure }: SarvamOptions) {
  const saved = join(purse.folder, "saved");
  let nextStart = 0;

  async function takeTurn() {
    const start = Math.max(Date.now(), nextStart);
    nextStart = start + paceMs;
    if (start > Date.now()) await new Promise((done) => setTimeout(done, start - Date.now()));
  }

  function reserve(kind: Kind, estimate: number) {
    try {
      return purse.reserve(kind, estimate);
    } catch (error: unknown) {
      if (error instanceof CapReachedError) throw new SarvamProblem("cap");
      throw error;
    }
  }

  async function ask<T>(request: Request<T>): Promise<T> {
    try {
      return await askOnce(request);
    } catch (error: unknown) {
      if (!(error instanceof NeverSentError)) throw error;
    }
    await new Promise((done) => setTimeout(done, PAUSE_BEFORE_RETRY_MS));
    return askOnce(request).catch((error: unknown) => {
      throw error instanceof NeverSentError ? new SarvamProblem("down") : error;
    });
  }

  async function askOnce<T>({ kind, path, body, estimate, answer, cost, signal }: Request<T>): Promise<T> {
    await takeTurn();
    signal?.throwIfAborted();
    const reservation = reserve(kind, estimate);
    const from = performance.now();
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const response = await send(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "api-subscription-key": key, ...(typeof body === "string" ? { "content-type": "application/json" } : {}) },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      redirect: "error",
      body,
    }).catch((error: unknown) => {
      const seconds = ((performance.now() - from) / 1000).toFixed(1);
      if (!signal?.aborted) onFailure?.(`${path}: ${error instanceof Error ? error.name : "failed"} after ${seconds} s`);
      if (wasNeverSent(error)) {
        reservation.settle(0);
        throw new NeverSentError(PROBLEMS.down);
      }
      throw new SarvamProblem("down");
    });
    if (!response.ok) {
      reservation.settle(0);
      onFailure?.(`${path}: status ${response.status}`);
      throw new SarvamProblem(response.status === 401 || response.status === 403 ? "key" : "down");
    }
    const parsed = answer.safeParse(await response.json().catch(() => null));
    onLatency?.(kind, performance.now() - from);
    if (!parsed.success) throw new SarvamProblem("answer");
    if (cost) reservation.settle(cost(parsed.data));
    return parsed.data;
  }

  async function once<T>(name: string, shape: z.ZodType<T>, pay: () => Promise<T>): Promise<T> {
    const path = join(saved, `${name}.json`);
    if (existsSync(path)) {
      const before = shape.safeParse(JSON.parse(readFileSync(path, "utf8")));
      if (before.success) return before.data;
    }
    const fresh = await pay();
    mkdirSync(saved, { recursive: true });
    writeFileSync(path, JSON.stringify(fresh));
    return fresh;
  }

  const lineName = ({ text, language, voiceId, pace = 1, model = VOICE_MODEL }: Line) => `line-${hashOf(model, voiceId, language, String(pace), text)}`;
  const soundFrom = ({ audios }: z.infer<typeof spokenAnswer>): Sound => ({ audio: audios[0] ?? "", mimeType: "audio/mpeg" });

  return {
    async chat({ messages, temperature, maxTokens, schema, signal }: ChatInput): Promise<string> {
      const body = JSON.stringify({
        model: CHAT_MODEL,
        temperature,
        max_tokens: maxTokens,
        messages,
        ...(schema ? { response_format: { type: "json_schema", json_schema: { ...schema, strict: true } } } : {}),
      });
      const { choices } = await ask({
        kind: "think",
        path: "/v2/chat/completions",
        body,
        signal,
        estimate: costOfThinking({ promptTokens: mayTakeTokens(body), completionTokens: maxTokens }),
        answer: chatAnswer,
        cost: ({ usage }) =>
          usage
            ? costOfThinking({ promptTokens: usage.prompt_tokens, completionTokens: usage.completion_tokens })
            : costOfThinking({ promptTokens: mayTakeTokens(body), completionTokens: maxTokens }),
      });
      return choices[0]?.message.content ?? "";
    },

    async hear({ audio, seconds, language, signal }: Clip): Promise<string> {
      const { transcript } = await once(`clip-${hashOf(HEARING_MODEL, language, audio)}`, heardAnswer, () => {
        const body = new FormData();
        body.append("file", new Blob([audio], { type: "audio/wav" }), "turn.wav");
        body.append("model", HEARING_MODEL);
        body.append("mode", "codemix");
        body.append("language_code", language);
        body.append("keyterms", JSON.stringify(KEYTERMS));
        return ask({ kind: "hear", path: "/speech-to-text", body, signal, estimate: costOfHearing(seconds), answer: heardAnswer });
      });
      return (transcript ?? "").trim();
    },

    async speak(line: Line): Promise<Sound> {
      const { text, language, voiceId, pace = 1, model = VOICE_MODEL, signal } = line;
      const body = JSON.stringify({
        text,
        language_code: language,
        model,
        speaker: voiceId,
        pace,
        output_audio_codec: "mp3",
      });
      return soundFrom(
        await once(lineName(line), spokenAnswer, () =>
          ask({ kind: "speak", path: "/text-to-speech", body, signal, estimate: costOfSpeaking(text, model), answer: spokenAnswer }),
        ),
      );
    },

    savedLine(line: Line): Sound | null {
      const path = join(saved, `${lineName(line)}.json`);
      if (!existsSync(path)) return null;
      const before = spokenAnswer.safeParse(JSON.parse(readFileSync(path, "utf8")));
      return before.success ? soundFrom(before.data) : null;
    },
  };
}

export type Sarvam = ReturnType<typeof createSarvam>;
