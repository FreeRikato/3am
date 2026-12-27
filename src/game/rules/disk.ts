import type { GameState, LevelFacts } from "@/game/shapes";
import type { Now } from "./types";

type Disk = Pick<GameState, "disk">;

export const usedGb = ({ disk }: Disk): number => disk.logsGb + disk.otherGb;

export const isFull = (state: Disk): boolean => usedGb(state) >= state.disk.sizeGb;

export function percentOf(used: number, size: number): number {
  return used >= size ? 100 : Math.min(99, Math.round((used / size) * 100));
}

export const diskPercent = (state: Disk): number => percentOf(usedGb(state), state.disk.sizeGb);

export function wholeGb(state: Disk) {
  const { sizeGb, otherGb } = state.disk;
  const used = isFull(state) ? sizeGb : Math.min(sizeGb - 1, Math.round(usedGb(state)));
  return { size: sizeGb, used, free: sizeGb - used, logs: used - otherGb, other: otherGb };
}

function growthGbPerMinute(level: LevelFacts, state: GameState): number {
  if (!state.settings.debugLogging) return 0;
  return state.part === 2 ? level.secondCall.growthGbPerMinute : level.logs.growthGbPerHour / 60;
}

export function passMinutes({ level, state, minutes }: Now & { readonly minutes: number }): GameState {
  const { disk, clock, turn } = state;
  const rate = growthGbPerMinute(level, state);
  const freeGb = disk.sizeGb - usedGb(state);
  const openMinutes = rate === 0 && freeGb > 0 ? minutes : Math.min(minutes, rate === 0 ? 0 : freeGb / rate);
  const saved = Math.floor(openMinutes * level.ordersPerMinute);
  return {
    ...state,
    clock: { elapsedSeconds: clock.elapsedSeconds + Math.round(minutes * 60) },
    diskReadings: [...state.diskReadings, { elapsedSeconds: clock.elapsedSeconds, usedGb: usedGb(state) }],
    disk: { ...disk, logsGb: Math.min(disk.sizeGb - disk.otherGb, disk.logsGb + rate * minutes) },
    scoreEvents: saved > 0 ? [...state.scoreEvents, { kind: "orders_saved", turn, count: saved }] : state.scoreEvents,
  };
}

export function minutesUntilSecondCall({ level, state }: Now): number {
  const { afterMinutes, ringsEarlyAtPercent } = level.secondCall;
  const rate = growthGbPerMinute(level, state);
  if (rate === 0) return afterMinutes;
  const roomGb = (state.disk.sizeGb * ringsEarlyAtPercent) / 100 - usedGb(state);
  return Math.min(afterMinutes, Math.max(0, roomGb / rate));
}
