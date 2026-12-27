import { z } from "zod";
import { actionSchema, type Action } from "@/game/shapes";

export const orderSchema = z.strictObject({
  text: z.string().min(1),
  language: z.enum(["tamil", "hindi", "english", "tamil-english", "hindi-english"]),
  nativeCheck: z.enum(["needed", "done", "not needed"]),
  pendingYes: actionSchema.nullable(),
  expected: actionSchema,
});
export type Order = z.infer<typeof orderSchema>;

const orderIn =
  (language: Order["language"], nativeCheck: Order["nativeCheck"]) =>
  (text: string, expected: Action, pendingYes: Action | null = null): Order => ({
    text,
    language,
    nativeCheck,
    pendingYes,
    expected,
  });

export const english = orderIn("english", "not needed");
export const tamil = orderIn("tamil", "needed");
export const hindi = orderIn("hindi", "needed");
export const tamilEnglish = orderIn("tamil-english", "needed");
export const hindiEnglish = orderIn("hindi-english", "needed");

export const deleteKeeping = (hours: number): Action => ({ do: "delete_logs", keep_last_hours: hours });
