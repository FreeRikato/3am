import { z } from "zod";
import { actionNames } from "./form";
import { levelLinesSchema, lineIdSchema, teamLinesSchema } from "./lines";
import { notesSchema } from "./notes";
import { reportWordsSchema } from "./review";

const actionName = z.enum(actionNames);
const releaseSchema = z.strictObject({ name: z.string().min(1), when: z.string().min(1), note: z.string().min(1) });

export const levelFactsSchema = z.strictObject({
  version: z.literal(3),
  id: z.string().min(1),
  title: z.string().min(1),
  cause: z.string().min(1),
  startsAt: z.iso.time({ precision: -1 }),
  minutesPerTurn: z.number().positive(),
  ordersStoppedMinutesBefore: z.number().positive(),
  ordersPerMinute: z.number().positive(),
  scoredMinutes: z.number().positive(),
  disk: z
    .strictObject({
      sizeGb: z.number().positive(),
      logsGb: z.number().nonnegative(),
      otherGb: z.number().nonnegative(),
    })
    .refine((disk) => disk.logsGb + disk.otherGb <= disk.sizeGb, "The files do not fit on the disk"),
  logs: z.strictObject({
    folder: z.string().startsWith("/"),
    growthGbPerHour: z.number().positive(),
    hoursWritten: z.number().positive(),
    usualKeepHours: z.number().positive(),
  }),
  debugSetting: z.strictObject({
    file: z.string().startsWith("/"),
    line: z.string().min(1),
    lineWhenOff: z.string().min(1),
  }),
  releases: z.strictObject({ current: releaseSchema, previous: releaseSchema }),
  machine: z.strictObject({
    hostname: z.string().min(1),
    user: z.string().min(1),
    date: z.iso.date(),
    upMinutes: z.number().positive(),
    cores: z.int().positive(),
    load: z.tuple([z.number(), z.number(), z.number()]),
    memoryMb: z.strictObject({ total: z.int(), free: z.int(), shared: z.int(), cache: z.int(), available: z.int() }),
    processes: z.array(
      z.strictObject({
        kind: z.enum(["system", "app", "session"]),
        user: z.string(),
        pid: z.int(),
        parent: z.int(),
        tty: z.string(),
        stat: z.string(),
        cpuPercent: z.number(),
        memoryMb: z.int(),
        virtualMb: z.int(),
        command: z.string(),
      }),
    ),
  }),
  secondCall: z.strictObject({
    afterMinutes: z.number().positive(),
    ringsEarlyAtPercent: z.number().positive().lt(100),
    growthGbPerMinute: z.number().positive(),
  }),
  clues: z.array(z.strictObject({ foundBy: actionName, line: lineIdSchema })).min(1),
  waysToWin: z.array(z.array(actionName).min(1)).min(1),
  riskyActions: z.array(actionName),
  lines: levelLinesSchema,
  team: teamLinesSchema,
  notes: notesSchema,
  report: reportWordsSchema,
});
export type LevelFacts = z.infer<typeof levelFactsSchema>;
