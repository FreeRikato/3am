import "server-only";
import { z } from "zod";
import { brainFormSchema, type BrainForm, type SpokenLine } from "@/game/shapes";
import type { Brain } from "./index";
import { linePrompt, lineRequest, understandPrompt, understandRequest } from "./prompts";

const SARVAM = "https://api.sarvam.ai";
const MODEL = "sarvam-105b-conversations";
const TIMEOUT_MS = 8000;

const answerSchema = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) });
const lineSchema = z.strictObject({ text: z.string().min(1), subtitle: z.string().min(1) });

type Send = (url: string, init: RequestInit) => Promise<Response>;

export type SarvamBrainOptions = {
  readonly key: string;
  readonly baseUrl?: string;
  readonly fetch?: Send;
  readonly onProblem?: (problem: string) => void;
};

export class BrainError extends Error {
  override readonly name = "BrainError";
}

type Question<T> = {
  readonly name: string;
  readonly schema: z.ZodType<T>;
  readonly system: string;
  readonly user: string;
  readonly temperature: number;
};

function jsonSchema(schema: z.ZodType) {
  const described = z.toJSONSchema(schema);
  delete described.$schema;
  return described;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new BrainError("The answer was not JSON");
  }
}

export function createSarvamBrain({ key, baseUrl = SARVAM, fetch: send = fetch, onProblem }: SarvamBrainOptions): Brain {
  async function ask<T>({ name, schema, system, user, temperature }: Question<T>): Promise<T> {
    const response = await send(`${baseUrl}/v2/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", "api-subscription-key": key },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "error",
      body: JSON.stringify({
        model: MODEL,
        temperature,
        max_tokens: 400,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_schema", json_schema: { name, strict: true, schema: jsonSchema(schema) } },
      }),
    }).catch(() => {
      throw new BrainError("Sarvam did not answer in time");
    });
    if (!response.ok) throw new BrainError(`Sarvam answered ${response.status}`);
    const answer = answerSchema.safeParse(await response.json().catch(() => null));
    if (!answer.success) throw new BrainError("The answer had no text");
    const parsed = schema.safeParse(parseJson(answer.data.choices[0]?.message.content ?? ""));
    if (!parsed.success) throw new BrainError("The answer did not fit the form");
    return parsed.data;
  }

  async function tryToAsk<T>(question: Question<T>): Promise<T | null> {
    try {
      return await ask(question);
    } catch (error: unknown) {
      onProblem?.(error instanceof BrainError ? error.message : "Something went wrong");
      return null;
    }
  }

  return {
    async understand({ level, state, heard }): Promise<BrainForm> {
      const question = {
        name: "order",
        schema: brainFormSchema,
        system: understandPrompt(level),
        user: understandRequest(state, heard),
      };
      return (
        (await tryToAsk({ ...question, temperature: 0 })) ??
        (await tryToAsk({ ...question, temperature: 0.3 })) ?? { steps: [{ do: "unclear" }], say: "unclear" }
      );
    },
    async writeLine(input): Promise<SpokenLine> {
      const line = await tryToAsk({
        name: "line",
        schema: lineSchema,
        system: linePrompt(input.state.language),
        user: lineRequest(input),
        temperature: 0.4,
      });
      return line ?? input.example;
    },
  };
}
