import { z } from "zod";
import { actionNames } from "./form";
import { levelLinesSchema, lineIdSchema } from "./lines";
import { teammateLineSchema } from "./talk";

const actionName = z.enum(actionNames);
const releaseSchema = z.strictObject({ name: z.string().min(1), when: z.string().min(1), note: z.string().min(1) });

export const levelFactsSchema = z.strictObject({
  version: z.literal(2),
  id: z.string().min(1),
  title: z.string().min(1),
  cause: z.string().min(1),
  startsAt: z.iso.time({ precision: -1 }),
  minutesPerTurn: z.number().positive(),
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
  secondCall: z.strictObject({
    afterMinutes: z.number().positive(),
    ringsEarlyAtPercent: z.number().positive().lt(100),
    growthGbPerMinute: z.number().positive(),
  }),
  clues: z.array(z.strictObject({ foundBy: actionName, line: lineIdSchema })).min(1),
  waysToWin: z.array(z.array(actionName).min(1)).min(1),
  riskyActions: z.array(actionName),
  opening: z.strictObject({
    firstCall: z.array(teammateLineSchema).min(1),
    secondCall: z.array(teammateLineSchema).min(1),
  }),
  lines: levelLinesSchema,
});
export type LevelFacts = z.infer<typeof levelFactsSchema>;
