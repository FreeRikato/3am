import { z } from "zod";
import { MAIN_LANGUAGES, SCRIPT_OF } from "./talk";

export const LONGEST_OUTAGE = 1500;
export const SHORTEST_OUTAGE = 20;

export const PLACES = ["logs", "database", "queue", "payments", "network", "certificate", "settings", "releases", "alerts", "server"] as const;
export const FIXES = ["restart", "undo_release", "change_setting", "renew", "clear_queue", "add_servers", "switch_over", "block_traffic"] as const;
export type Place = (typeof PLACES)[number];
export type Fix = (typeof FIXES)[number];

const TEAM = /karthik|selvam|divya|கார்த்திக்|செல்வம்|திவ்யா|कार्तिक|सेल्वम|दिव्या/i;
const upTo = (letters: number) =>
  z
    .string()
    .min(1)
    .max(letters)
    .refine((words) => !/[{}]/.test(words), "Curly brackets are not allowed");
const line = upTo(150);
const said = z.strictObject({ english: line, spoken: line });
const fix = z.strictObject({ how: z.enum(FIXES), order: said, done: said });
const look = z.strictObject({ where: z.enum(PLACES), output: upTo(700), order: said, says: said });

export const madeDraftSchema = z.strictObject({
  title: upTo(100),
  cause: upTo(260),
  opening: line,
  problem: said,
  looks: z.strictObject({ first: look, second: look, third: look }),
  tempting: fix,
  real: fix,
});
export const looksIn = ({ looks: { first, second, third } }: Pick<z.infer<typeof madeDraftSchema>, "looks">) => [first, second, third] as const;

export const madeFormSchema = z.strictObject({ language: z.enum(MAIN_LANGUAGES), ...madeDraftSchema.shape }).superRefine((form, context) => {
  const say = (message: string) => context.addIssue({ code: "custom", message });
  const looks = looksIn(form);
  if (new Set(looks.map(({ where }) => where)).size !== looks.length) say("Each look needs its own place");
  if (form.tempting.how === form.real.how) say("The two fixes must be different");
  const lines = [form.problem, form.tempting.order, form.tempting.done, form.real.order, form.real.done, ...looks.flatMap(({ order, says }) => [order, says])];
  if (form.language !== "english" && !lines.every(({ spoken }) => SCRIPT_OF[form.language].test(spoken))) say(`Every spoken line must be written in ${form.language} letters`);
  if ([form.opening, ...lines.flatMap(({ english, spoken }) => [english, spoken])].some((words) => TEAM.test(words))) say("Write only the words that are said. Never name Karthik, Selvam or Divya in a line");
  const orders = [form.tempting, form.real, ...looks].flatMap(({ order }) => [order.english.toLowerCase(), order.spoken.toLowerCase()]);
  if (new Set(orders).size < orders.length / (form.language === "english" ? 2 : 1)) say("Every order must be different");
});
export type MadeForm = z.infer<typeof madeFormSchema>;

const madeLevel = z.strictObject({ levelId: z.literal("made"), madeId: z.uuid(), note: z.null() });
const ourLevel = z.strictObject({ levelId: z.enum(["level-2", "level-3"]), madeId: z.null(), note: z.string().min(1) });
export const madeAnswerSchema = z.discriminatedUnion("levelId", [madeLevel, ourLevel]);
export type MadeAnswer = z.infer<typeof madeAnswerSchema>;
