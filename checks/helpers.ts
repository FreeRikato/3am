import { takeTurn, type TurnResult } from "@/game/rules";
import { pretendServer } from "@/game/server";
import { brainFormSchema, gameStateSchema, type Action, type BrainForm, type GameState } from "@/game/shapes";
import { level1 } from "@/levels/level-1";

export const keepFourHours: Action = { do: "delete_logs", keep_last_hours: 4 };
export const deleteEverything: Action = { do: "delete_logs", keep_last_hours: 0 };

export const fillForm = (action: Action): BrainForm => brainFormSchema.parse({ ...action, say: "Okay." });

export function stateWith(changes: Partial<GameState> = {}): GameState {
  return gameStateSchema.parse({
    version: 1,
    callId: "call-1",
    levelId: level1.id,
    turn: 0,
    part: 1,
    disk: level1.disk,
    settings: { debugLogging: true },
    pendingYes: null,
    talk: [],
    clock: { elapsedSeconds: 0 },
    scoreEvents: [],
    ...changes,
  });
}

export const diskPercent = ({ disk }: GameState): number =>
  Math.round(((disk.logsGb + disk.otherGb) / disk.sizeGb) * 100);

export function order(state: GameState, action: Action, turn = state.turn + 1): Promise<TurnResult> {
  return takeTurn({ level: level1, state, turn, heard: action.do, form: fillForm(action), server: pretendServer });
}

export async function orderAndSayYes(state: GameState, action: Action): Promise<TurnResult> {
  const asked = await order(state, action);
  return order(asked.state, { do: "yes" });
}

export const outcomeOf = ({ events }: TurnResult): string | undefined =>
  events.find((event) => event.type === "ended")?.outcome;
