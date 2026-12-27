import { z } from "zod";

export const teammateSchema = z.enum(["karthik", "selvam", "divya"]);
export type Teammate = z.infer<typeof teammateSchema>;

export const teammateLineSchema = z.strictObject({
  who: teammateSchema,
  text: z.string().min(1),
});
