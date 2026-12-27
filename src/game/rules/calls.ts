import type { GameState, Language } from "@/game/shapes";
import { minutesUntilSecondCall, passMinutes } from "./disk";
import type { Now } from "./types";

type StartInput = Pick<Now, "level"> & { readonly callId: string; readonly language: Language };

export function startCall({ level, callId, language }: StartInput): GameState {
  const { hoursWritten, growthGbPerHour } = level.logs;
  return {
    version: 2,
    callId,
    levelId: level.id,
    language,
    turn: 0,
    part: 1,
    outcome: null,
    disk: { ...level.disk },
    diskReadings: Array.from({ length: hoursWritten }, (_, hour) => ({
      elapsedSeconds: (hour - hoursWritten) * 3600,
      usedGb: level.disk.otherGb + hour * growthGbPerHour,
    })),
    settings: { debugLogging: true, releaseUndone: false },
    pendingYes: [],
    talk: level.opening.firstCall.map((line) => ({ ...line })),
    clock: { elapsedSeconds: 0 },
    scoreEvents: [],
  };
}

export function startSecondCall({ level, state }: Now): GameState {
  const later = passMinutes({ level, state, minutes: minutesUntilSecondCall({ level, state }) });
  return {
    ...later,
    turn: state.turn + 1,
    part: 2,
    outcome: null,
    pendingYes: [],
    talk: [...state.talk, ...level.opening.secondCall],
  };
}
