import { z } from "zod";
import { teammateSchema, type Teammate } from "./talk";

export const LONGEST_NAME = 14;
export const OUR_NAMES: Record<Teammate, string> = { karthik: "Karthik", selvam: "Selvam", divya: "Divya" };

const nameSchema = z.string().trim().min(1).max(LONGEST_NAME).regex(/^[\p{L}\p{M}]+( [\p{L}\p{M}]+)*$/u);

export const teamNamesSchema = z
  .strictObject({ karthik: nameSchema, selvam: nameSchema, divya: nameSchema })
  .refine((names) => new Set(Object.values(names).map((name) => name.toLowerCase())).size === teammateSchema.options.length, "Two people can't share a name");
export type TeamNames = z.infer<typeof teamNamesSchema>;

const swap = (text: string, pairs: readonly (readonly [from: string, to: string])[]): string => {
  const known = new Map(pairs.map(([from, to]) => [from.toLowerCase(), to]));
  const anyOf = pairs.map(([from]) => from).toSorted((one, other) => other.length - one.length).join("|");
  return text.replace(new RegExp(`(?<![\\p{L}\\p{M}])(?:${anyOf})(?![\\p{L}\\p{M}])`, "giu"), (found) => known.get(found.toLowerCase()) ?? found);
};

export const withTheirNames = (names: TeamNames, text: string): string => swap(text, teammateSchema.options.map((who) => [OUR_NAMES[who], names[who]]));
export const withOurNames = (names: TeamNames, text: string): string => swap(text, teammateSchema.options.map((who) => [names[who], OUR_NAMES[who]]));
