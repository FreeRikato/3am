import "server-only";
import { z } from "zod";
import { CALLS_PER_PERSON, dayIn, IDLE_MS, PLAYERS_AT_ONCE, RUPEES_TO_START, TURNS_PER_CALL, TURNS_PER_MINUTE } from "./limits";
import type { SharedPurse } from "./purse";
import type { Redis } from "./redis";

const KEEP_SECONDS = 24 * 60 * 60;
const ACTIVE = "active";
const count = z.number();
const passSchema = z.strictObject({ visitor: z.string(), firstCall: z.string() });

type Visit = { readonly visitor: string; readonly callId: string };
type DoorOptions = { readonly redis: Redis; readonly purse: Pick<SharedPurse, "hasRoomFor">; readonly now?: () => number };

export function createDoor({ redis, purse, now = Date.now }: DoorOptions) {
  const passKey = (callId: string) => `pass:${callId}`;

  async function passOf({ visitor, callId }: Visit) {
    const [found] = await redis.run(["GET", passKey(callId)]);
    if (typeof found !== "string") return null;
    const pass = passSchema.parse(JSON.parse(found));
    return pass.visitor === visitor ? pass : null;
  }

  const givePass = (callId: string, pass: z.infer<typeof passSchema>) =>
    redis.run(["SET", passKey(callId), JSON.stringify(pass), "EX", KEEP_SECONDS], ["ZADD", ACTIVE, now(), callId]);

  const leave = async (callId: string) => void (await redis.run(["ZREM", ACTIVE, callId]));

  async function takeTurn(visit: Visit) {
    const pass = await passOf(visit);
    if (!pass) return { answer: "no_pass" as const };
    const turns = `turns:${pass.firstCall}`;
    const minute = `${turns}:${Math.floor(now() / 60_000)}`;
    const [all, thisMinute] = await redis.run(
      ["INCR", turns],
      ["INCR", minute],
      ["EXPIRE", turns, KEEP_SECONDS],
      ["EXPIRE", minute, 120],
      ["ZADD", ACTIVE, now(), visit.callId],
    );
    if (count.parse(all) > TURNS_PER_CALL) return { answer: "call_limit" as const };
    if (count.parse(thisMinute) > TURNS_PER_MINUTE) return { answer: "busy" as const };
    return { answer: "open" as const, pass };
  }

  return {
    leave,
    owns: async (visit: Visit) => (await passOf(visit)) !== null,
    async startCall({ visitor, callId }: Visit): Promise<"open" | "busy" | "no_calls" | "day_over"> {
      if (!(await purse.hasRoomFor(RUPEES_TO_START))) return "day_over";
      const [, , playing] = await redis.run(["ZREMRANGEBYSCORE", ACTIVE, 0, now() - IDLE_MS], ["ZADD", ACTIVE, now(), callId], ["ZCARD", ACTIVE]);
      if (count.parse(playing) > PLAYERS_AT_ONCE) {
        await leave(callId);
        return "busy";
      }
      const lastCall = `last:${visitor}`;
      const [left] = await redis.run(["GET", lastCall], ["SET", lastCall, callId, "EX", KEEP_SECONDS]);
      if (typeof left === "string") await leave(left);
      const calls = `calls:${dayIn(now())}:${visitor}`;
      const [made] = await redis.run(["INCR", calls], ["EXPIRE", calls, KEEP_SECONDS]);
      if (count.parse(made) > CALLS_PER_PERSON) {
        await leave(callId);
        return "no_calls";
      }
      await givePass(callId, { visitor, firstCall: callId });
      return "open";
    },
    async takeTurn(visit: Visit) {
      return (await takeTurn(visit)).answer;
    },
    async rewind({ visitor, from, callId }: Visit & { readonly from: string }) {
      const { answer, pass } = await takeTurn({ visitor, callId: from });
      if (!pass) return answer;
      await leave(from);
      await givePass(callId, pass);
      return answer;
    },
  };
}

export type Door = ReturnType<typeof createDoor>;
