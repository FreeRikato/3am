import { z } from "zod";
import { isFull } from "@/game/rules/disk";

const FIRST_LEVEL = "level-1";

const deletion = z.object({ do: z.literal("delete_logs"), keep_last_hours: z.number() });
const shown = z.object({
  levelId: z.string().catch(""),
  turn: z.number().catch(0),
  part: z.number().catch(1),
  outcome: z.string().nullable().catch(null),
  disk: z.object({ sizeGb: z.number(), logsGb: z.number(), otherGb: z.number() }).nullable().catch(null),
  settings: z.object({ debugLogging: z.boolean().nullable().catch(null) }).catch({ debugLogging: null }),
  pendingYes: z.array(z.unknown()).catch([]),
  done: z.array(z.object({ do: z.string() })).catch([]),
  scoreEvents: z.array(z.object({ kind: z.string() })).catch([]),
  rewoundFrom: z.object({ turn: z.number() }).nullable().catch(null),
});

type Shop = "down" | "up" | "unknown";
export type Facts = {
  readonly shop: Shop;
  readonly turn: number;
  readonly part: number;
  readonly outcome: string | null;
  readonly isCauseOff: boolean;
  readonly isRewound: boolean;
  readonly waitsFor: "nothing" | "delete_all" | "delete_some" | "something";
  readonly did: readonly string[];
  readonly scored: readonly string[];
};

const UNKNOWN: Facts = { shop: "unknown", turn: 0, part: 1, outcome: null, isCauseOff: false, isRewound: false, waitsFor: "nothing", did: [], scored: [] };
const known = new WeakMap<object, Facts>();

type Shown = z.infer<typeof shown>;

function shopIn({ disk, levelId, scoreEvents }: Shown): Shop {
  if (disk && isFull({ disk })) return "down";
  const last = scoreEvents.findLast(({ kind }) => kind === "app_back" || kind === "disk_full_again");
  if (last) return last.kind === "app_back" ? "up" : "down";
  return disk && levelId === FIRST_LEVEL ? "up" : "unknown";
}

function waitingIn(pendingYes: readonly unknown[]): Facts["waitsFor"] {
  if (pendingYes.length === 0) return "nothing";
  const deletions = pendingYes.map((step) => deletion.safeParse(step)).filter(({ success }) => success);
  if (deletions.length === 0) return "something";
  return deletions.some(({ data }) => data?.keep_last_hours === 0) ? "delete_all" : "delete_some";
}

function read(state: object): Facts {
  const { success, data } = shown.safeParse(state);
  if (!success) return UNKNOWN;
  return {
    shop: shopIn(data),
    turn: data.turn,
    part: data.part,
    outcome: data.outcome,
    isCauseOff: data.settings.debugLogging === false || data.scoreEvents.some(({ kind }) => kind === "cause_fixed"),
    isRewound: data.rewoundFrom !== null && data.turn < data.rewoundFrom.turn,
    waitsFor: waitingIn(data.pendingYes),
    did: data.done.map((one) => one.do),
    scored: data.scoreEvents.map(({ kind }) => kind),
  };
}

export function factsOf(state: object | null): Facts {
  if (!state) return UNKNOWN;
  const facts = known.get(state) ?? read(state);
  known.set(state, facts);
  return facts;
}
