import { z } from "zod";

const deleteLogs = z.strictObject({
  do: z.literal("delete_logs"),
  keep_last_hours: z.number().nonnegative(),
});

const withoutBlanks = z.strictObject({
  do: z.enum([
    "check_errors",
    "check_disk",
    "find_big",
    "find_log_writer",
    "turn_off_debug",
    "undo_release",
    "restart",
    "add_disk",
    "yes",
    "no",
    "answer_question",
    "off_topic",
    "unclear",
  ]),
});

const say = { say: z.string().min(1) };

export const actionSchema = z.discriminatedUnion("do", [deleteLogs, withoutBlanks]);
export type Action = z.infer<typeof actionSchema>;

export const actionNames = [deleteLogs.shape.do.value, ...withoutBlanks.shape.do.options] as const;

export const brainFormSchema = z
  .discriminatedUnion("do", [deleteLogs.extend(say), withoutBlanks.extend(say)])
  .meta({ id: "brain-form-v1" });
export type BrainForm = z.infer<typeof brainFormSchema>;
