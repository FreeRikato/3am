import { z } from "zod";

const deleteLogs = z.strictObject({
  do: z.literal("delete_logs"),
  keep_last_hours: z.number().nonnegative(),
});

const openPage = z.strictObject({
  do: z.literal("open_page"),
  page: z.enum(["shop", "graphs", "releases"]),
});

const teamMessage = z.strictObject({
  do: z.literal("team_message"),
  text: z.string().min(1).max(300),
});

export const topicSchema = z.enum(["disk", "logs", "debug_logging", "release", "restart", "df", "server", "retry", "error", "other"]);
export type Topic = z.infer<typeof topicSchema>;

const explain = z.strictObject({ do: z.literal("explain"), topic: topicSchema });

const lookUp = z.strictObject({
  do: z.literal("look_up"),
  command: z.string().min(1).max(200),
});

const answerQuestion = z.strictObject({
  do: z.literal("answer_question"),
  about: z.enum(["problem", "deleting", "time", "next_step"]),
});

const askTeam = z.strictObject({
  do: z.literal("ask_team"),
  about: z.enum(["customers", "voice_notes", "orders", "client"]),
});

const tellClient = z.strictObject({
  do: z.literal("tell_client"),
  broke: z.enum(["disk_full", "debug_logging", "other", "not_said"]),
  done: z.enum(["cleared_logs", "stopped_cause", "both", "restarted", "still_working", "not_said"]),
  fixed: z.enum(["all_fixed", "not_yet", "not_said"]),
});

const wontDo = z.strictObject({
  do: z.literal("wont_do"),
  about: z.enum(["database", "cache", "retries", "other"]),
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
    "off_topic",
    "unclear",
  ]),
});

const withBlanks = [deleteLogs, openPage, teamMessage, explain, lookUp, answerQuestion, askTeam, tellClient, wontDo] as const;

export const actionSchema = z.discriminatedUnion("do", [...withBlanks, withoutBlanks]);
export type Action = z.infer<typeof actionSchema>;

export const actionNames = [
  ...withBlanks.map((action) => action.shape.do.value),
  ...withoutBlanks.shape.do.options,
] as const;

const say = z.string().min(1).max(500);
export const brainFormSchema = z
  .strictObject({ steps: z.array(actionSchema).min(1).max(3), say })
  .meta({ title: "brain-form-v3" });

const orderSchema = z.discriminatedUnion("do", [
  ...withBlanks,
  z.strictObject({ do: withoutBlanks.shape.do.exclude(["yes"]) }),
]);
export const orderFormSchema = z
  .strictObject({ steps: z.array(orderSchema).min(1).max(3), say })
  .meta({ title: "brain-form-v3" });
export type BrainForm = z.infer<typeof brainFormSchema>;
