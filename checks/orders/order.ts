import { z } from "zod";
import { actionSchema, type Action } from "@/game/shapes";
import { level1 } from "@/levels/level-1";

export const orderSchema = z.strictObject({
  text: z.string().min(1),
  language: z.enum(["tamil", "hindi", "english", "tamil-english", "hindi-english"]),
  nativeCheck: z.enum(["needed", "done", "not needed"]),
  pendingYes: z.array(actionSchema),
  before: z.string().nullable(),
  expected: z.array(actionSchema).min(1).max(3),
});
export type Order = z.infer<typeof orderSchema>;

type Context = { readonly pendingYes?: Action; readonly before?: string };

const orderIn =
  (language: Order["language"], nativeCheck: Order["nativeCheck"]) =>
  (text: string, expected: Action | Action[], { pendingYes, before = undefined }: Context = {}): Order => ({
    text,
    language,
    nativeCheck,
    pendingYes: pendingYes ? [pendingYes] : [],
    before: before ?? null,
    expected: Array.isArray(expected) ? expected : [expected],
  });

export const english = orderIn("english", "not needed");
export const tamil = orderIn("tamil", "needed");
export const hindi = orderIn("hindi", "needed");
export const tamilEnglish = orderIn("tamil-english", "needed");
export const hindiEnglish = orderIn("hindi-english", "needed");

export const deleteKeeping = (hours: number): Action => ({ do: "delete_logs", keep_last_hours: hours });
export const askTeam = (about: "customers" | "voice_notes" | "orders" | "client"): Action => ({ do: "ask_team", about });
type Update = Extract<Action, { do: "tell_client" }>;
export const tellClient = (broke: Update["broke"], done: Update["done"], fixed: Update["fixed"]): Action => ({ do: "tell_client", broke, done, fixed });
export const KARTHIK_ASKED: Context = { before: level1.team.karthik.want_update };
export const askedToDelete = (hours: number): Context => ({ pendingYes: deleteKeeping(hours) });

function blanks(action: Action): string {
  switch (action.do) {
    case "delete_logs":
      return String(action.keep_last_hours);
    case "open_page":
      return action.page;
    case "answer_question":
    case "ask_team":
    case "wont_do":
      return action.about;
    case "tell_client":
      return `${action.broke} ${action.done} ${action.fixed}`;
    case "explain":
      return action.topic;
    default:
      return "";
  }
}

const summary = (steps: readonly Action[]): string => steps.map((step) => `${step.do} ${blanks(step)}`.trim()).join(", ");

export const isExpected = (order: Order, steps: readonly Action[]): boolean => summary(order.expected) === summary(steps);
export const describeSteps = summary;
