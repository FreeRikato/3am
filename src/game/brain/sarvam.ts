import "server-only";
import { z } from "zod";
import { SarvamProblem, type Sarvam } from "@/game/sarvam/client";
import { brainFormSchema, languageOf, orderFormSchema, type BrainForm, type SpokenLine } from "@/game/shapes";
import { settleHours } from "./hours";
import type { Brain } from "./index";
import { englishPrompt, englishRequest, linePrompt, lineRequest, understandPrompt, understandRequest } from "./prompts";

const PAUSE_BEFORE_RETRY_MS = 400;
const englishSchema = z.strictObject({ english: z.string().min(1).max(500) });
const lineSchema = z.strictObject({ text: z.string().min(1), subtitle: z.string().min(1) });

type BrainOptions = { readonly sarvam: Pick<Sarvam, "chat">; readonly onProblem?: (problem: string) => void };

type Question<T> = {
  readonly name: string;
  readonly schema: z.ZodType<T>;
  readonly system: string;
  readonly user: string;
  readonly temperature: number;
  readonly signal?: AbortSignal;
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
    throw new SarvamProblem("answer");
  }
}

export function createSarvamBrain({ sarvam, onProblem }: BrainOptions): Brain {
  async function ask<T>({ name, schema, system, user, temperature, signal }: Question<T>): Promise<T> {
    const content = await sarvam.chat({
      temperature,
      maxTokens: 400,
      signal,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      schema: { name, schema: jsonSchema(schema) },
    });
    const parsed = schema.safeParse(parseJson(content));
    if (!parsed.success) throw new SarvamProblem("answer");
    return parsed.data;
  }

  function note(error: unknown): SarvamProblem {
    if (!(error instanceof SarvamProblem)) throw error;
    onProblem?.(error.message);
    return error;
  }

  return {
    async understand({ level, state, heard, onlyOrders, signal }): Promise<BrainForm> {
      const settle = (form: BrainForm): BrainForm => ({ ...form, steps: settleHours({ level, state, heard }, form.steps) });
      const question = {
        name: "order",
        schema: onlyOrders ? orderFormSchema : brainFormSchema,
        system: understandPrompt(level),
        user: understandRequest({ level, state }, heard),
        signal,
      };
      try {
        return settle(await ask({ ...question, temperature: 0 }));
      } catch (error: unknown) {
        const { kind } = note(error);
        if (kind === "cap" || kind === "key") throw error;
      }
      await new Promise((done) => setTimeout(done, PAUSE_BEFORE_RETRY_MS));
      try {
        return settle(await ask({ ...question, temperature: 0.3 }));
      } catch (error: unknown) {
        if (note(error).kind !== "answer") throw error;
        return { steps: [{ do: "unclear" }], say: "unclear" };
      }
    },
    async inEnglish({ heard, language, asked, signal }): Promise<string> {
      const { english } = await ask({
        name: "english",
        schema: englishSchema,
        system: englishPrompt(language),
        user: englishRequest({ heard, asked }),
        temperature: 0,
        signal,
      });
      return english;
    },
    async writeLine(input): Promise<SpokenLine> {
      const question = {
        name: "line",
        schema: lineSchema,
        system: linePrompt({ who: input.who, language: input.state.language }),
        user: lineRequest(input),
        temperature: 0.4,
        signal: input.signal,
      };
      try {
        const line = await ask(question);
        return languageOf({ who: input.who, language: input.state.language }) === "english" ? { ...line, subtitle: line.text } : line;
      } catch (error: unknown) {
        note(error);
        return input.example;
      }
    },
  };
}
