import { z } from "zod";
import { reviewSchema } from "./review";
import { gameStateSchema, outcomeSchema } from "./state";
import { languageSchema, speakerSchema, spokenLanguageSchema, teammateSchema } from "./talk";

const ids = {
  version: z.literal(3),
  callId: z.string().min(1),
  turn: z.int().nonnegative(),
};

export const problemSchema = z.enum(["no_key", "key", "cap", "down", "answer", "unheard", "too_long", "no_voice", "call_lost", "no_save", "busy", "no_calls", "day_over", "call_limit", "no_level"]);
export type Problem = z.infer<typeof problemSchema>;

export const soundSchema = z.strictObject({ audio: z.string().min(1), mimeType: z.string().min(1) });
export type Sound = z.infer<typeof soundSchema>;

export const pageSchema = z.discriminatedUnion("page", [
  z.strictObject({ page: z.literal("shop"), ordersWorking: z.boolean(), message: z.string() }),
  z.strictObject({
    page: z.literal("graphs"),
    diskPercent: z.int().min(0).max(100),
    points: z.array(z.strictObject({ time: z.string(), diskPercent: z.int().min(0).max(100) })),
  }),
  z.strictObject({
    page: z.literal("releases"),
    releases: z.array(z.strictObject({ name: z.string(), when: z.string(), note: z.string(), live: z.boolean() })),
  }),
  z.strictObject({ page: z.literal("chat"), text: z.string() }),
  z.strictObject({
    page: z.literal("chart"),
    address: z.string(),
    title: z.string(),
    most: z.number().positive(),
    points: z.array(z.strictObject({ time: z.string(), value: z.number().nonnegative() })).min(1),
  }),
  z.strictObject({
    page: z.literal("table"),
    address: z.string(),
    title: z.string(),
    columns: z.array(z.string()).min(1),
    rows: z.array(z.strictObject({ cells: z.array(z.string()), isMarked: z.boolean() })),
  }),
]);
export type Page = z.infer<typeof pageSchema>;

export const gameEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ ...ids, type: z.literal("heard"), text: z.string() }),
  z.strictObject({
    ...ids,
    type: z.literal("screen"),
    command: z.string(),
    output: z.string(),
    page: pageSchema.nullable(),
    disk: z.array(z.int().min(0).max(100)).optional(),
  }),
  z.strictObject({
    ...ids,
    type: z.literal("line"),
    who: speakerSchema,
    spokenIn: spokenLanguageSchema,
    text: z.string().min(1),
    subtitle: z.string().min(1),
  }),
  z.strictObject({ ...ids, type: z.literal("state"), state: gameStateSchema }),
  z.strictObject({ ...ids, type: z.literal("ended"), outcome: outcomeSchema, stars: z.int().min(0).max(3), points: z.int().nonnegative(), ringsAgainAtSeconds: z.number().nullable() }),
  z.strictObject({ ...ids, type: z.literal("review"), ...reviewSchema.shape }),
  z.strictObject({ ...ids, type: z.literal("error"), problem: problemSchema, message: z.string().min(1) }),
  z.strictObject({ ...ids, type: z.literal("voice"), ...soundSchema.shape }),
  z.strictObject({
    ...ids,
    type: z.literal("waiting_lines"),
    lines: z.array(z.strictObject({ who: teammateSchema, when: z.enum(["first", "restarting", "long_wait"]), spokenIn: languageSchema, text: z.string().min(1), subtitle: z.string().min(1), sound: soundSchema.nullable() })),
  }),
]);
export type GameEvent = z.infer<typeof gameEventSchema>;
