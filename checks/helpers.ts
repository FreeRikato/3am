import { takeTurn, type TurnResult } from "@/game/rules";
import { pretendServer } from "@/game/server";
import { brainFormSchema, gameStateSchema, type Action, type BrainForm, type GameState } from "@/game/shapes";
import { level1 } from "@/levels/level-1";

export const keepFourHours: Action = { do: "delete_logs", keep_last_hours: 4 };
export const deleteEverything: Action = { do: "delete_logs", keep_last_hours: 0 };

export const fillForm = (...steps: readonly Action[]): BrainForm => brainFormSchema.parse({ steps, say: "Okay." });

export function stateWith(changes: Partial<GameState> = {}): GameState {
  return gameStateSchema.parse({
    version: 3,
    callId: "call-1",
    levelId: level1.id,
    language: "english",
    hints: true,
    turn: 0,
    part: 1,
    outcome: null,
    disk: level1.disk,
    diskReadings: [],
    settings: { debugLogging: true, releaseUndone: false },
    pendingYes: [],
    offered: null,
    talk: [],
    done: [],
    clock: { elapsedSeconds: 0 },
    appStartedSeconds: -level1.logs.hoursWritten * 3600,
    scoreEvents: [],
    notes: { offered: false, played: [] },
    update: { asked: false, told: [] },
    rewoundFrom: null,
    ...changes,
  });
}

export const diskWithLogs = (logsGb: number): GameState["disk"] => ({ ...level1.disk, logsGb });

export const secondCallAt = (percent: number): GameState =>
  stateWith({ turn: 5, part: 2, disk: diskWithLogs(percent * 2 - level1.disk.otherGb) });

export function diskPercent({ disk }: GameState): number {
  const used = disk.logsGb + disk.otherGb;
  return used >= disk.sizeGb ? 100 : Math.min(99, Math.round((used / disk.sizeGb) * 100));
}

type Orders = Action | readonly Action[];
const isList = (orders: Orders): orders is readonly Action[] => Array.isArray(orders);

export function order(state: GameState, orders: Orders, turn = state.turn + 1): Promise<TurnResult> {
  const steps = isList(orders) ? orders : [orders];
  const heard = steps.map((step) => step.do).join(", ");
  const minutes = level1.minutesPerTurn;
  return takeTurn({ level: level1, state, turn, heard, form: fillForm(...steps), server: pretendServer, minutes });
}

export async function orderAndSayYes(state: GameState, orders: Orders): Promise<TurnResult> {
  const asked = await order(state, orders);
  return order(asked.state, { do: "yes" });
}

export const outcomeOf = ({ events }: TurnResult): string | undefined =>
  events.find((event) => event.type === "ended")?.outcome;

export const kindsOf = (state: GameState): string[] => state.scoreEvents.map((event) => event.kind);
