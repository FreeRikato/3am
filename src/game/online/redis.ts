import "server-only";
import { z } from "zod";

export type Command = readonly [name: string, ...args: (string | number)[]];
export type Redis = { run(...commands: readonly Command[]): Promise<readonly unknown[]> };

const answersSchema = z.array(z.strictObject({ result: z.unknown() }));
const TIMEOUT_MS = 4_000;

export class RedisError extends Error {
  override readonly name = "RedisError";
}

type RedisOptions = { readonly url: string; readonly token: string };

export function openRedis({ url, token }: RedisOptions): Redis {
  return {
    async run(...commands) {
      const response = await fetch(`${url}/multi-exec`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify(commands),
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }).catch(() => null);
      if (!response?.ok) throw new RedisError(`The database did not answer (${response?.status ?? "no reply"})`);
      const answers = answersSchema.safeParse(await response.json().catch(() => null));
      if (!answers.success || answers.data.length !== commands.length) throw new RedisError("The database sent an answer we could not use");
      return answers.data.map(({ result }) => result);
    },
  };
}
