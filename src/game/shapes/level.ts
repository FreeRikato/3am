import { z } from "zod";
import { actionNames } from "./form";
import { teammateLineSchema } from "./talk";

const actionName = z.enum(actionNames);

export const levelFactsSchema = z.strictObject({
  version: z.literal(1),
  id: z.string().min(1),
  title: z.string().min(1),
  cause: z.string().min(1),
  startsAt: z.iso.time({ precision: -1 }),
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
  }),
  secondCallAfterMinutes: z.number().positive(),
  clues: z.array(z.strictObject({ foundBy: actionName, fact: z.string().min(1) })).min(1),
  waysToWin: z.array(z.array(actionName).min(1)).min(1),
  riskyActions: z.array(actionName),
  opening: z.strictObject({
    firstCall: z.array(teammateLineSchema).min(1),
    secondCall: z.array(teammateLineSchema).min(1),
  }),
});
export type LevelFacts = z.infer<typeof levelFactsSchema>;
