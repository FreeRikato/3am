import type { GameState, KarthikLineId, Language } from "@/game/shapes";
import { sayLine } from "./facts";
import { sayDivya, sayKarthik } from "./team";
import { minutesUntilSecondCall, passMinutes } from "./disk";
import type { Now } from "./types";

type StartInput = Pick<Now, "level"> & { readonly callId: string; readonly language: Language; readonly hints: boolean };

export function startCall({ level, callId, language, hints }: StartInput): GameState {
  const { hoursWritten, growthGbPerHour } = level.logs;
  const state: GameState = {
    version: 3,
    callId,
    levelId: level.id,
    language,
    hints,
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
    offered: null,
    talk: [],
    done: [],
    clock: { elapsedSeconds: 0 },
    appStartedSeconds: -hoursWritten * 3600,
    scoreEvents: [],
    notes: { offered: false, played: [] },
    update: { asked: false, told: [] },
    rewoundFrom: null,
  };
  const now = { level, state };
  return { ...state, talk: [sayKarthik(now, "opening_first"), sayDivya(now, "opening_first")] };
}

function whatComesBack({ update }: GameState, wiped: boolean): KarthikLineId {
  const saidFixed = update.told.some(({ tooEarly }) => tooEarly);
  if (wiped) return saidFixed ? "opening_second_fixed_wants_log" : "opening_second_wants_log";
  if (saidFixed) return "opening_second_fixed";
  return update.told.length > 0 ? "opening_second_honest" : "opening_second";
}

export function startSecondCall({ level, state }: Now): GameState {
  const later = passMinutes({ level, state, minutes: minutesUntilSecondCall({ level, state }) });
  const second: GameState = {
    ...later,
    turn: state.turn + 1,
    part: 2,
    outcome: null,
    pendingYes: [],
    offered: null,
  };
  const now = { level, state: second };
  const wiped = state.scoreEvents.some(({ kind }) => kind === "evidence_lost");
  return { ...second, talk: [...state.talk, sayKarthik(now, whatComesBack(state, wiped)), sayLine(now, wiped ? "climbing_no_logs" : "disk_climbing")] };
}
