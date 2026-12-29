import type { GameState } from "@/game/shapes";
import { isFull, ordersIn } from "./disk";
import type { Now, Stars } from "./types";

const POINTS_PER_ORDER = 10;
const POINTS_PER_STAR = 20_000;
const POINTS_FOR_FIRST_CALL_FIX = 7000;
const POINTS_FOR_HINTS_OFF = 3000;

export const hasWon = ({ state }: Now): boolean => !state.settings.debugLogging && !isFull(state);

export function countStars({ state }: Now): Stars {
  if (isFull(state)) return 0;
  if (state.settings.debugLogging) return 1;
  return state.scoreEvents.some((event) => event.kind === "evidence_lost") ? 2 : 3;
}

export function addOrdersAfterCall({ level, state }: Now): GameState {
  const night = { ...state, part: 2 } as const;
  const count = ordersIn({ level, state: night, minutes: level.scoredMinutes });
  if (count === 0) return state;
  return { ...state, scoreEvents: [...state.scoreEvents, { kind: "orders_after_call", turn: state.turn, count }] };
}

export function pointsWith({ state, stars }: { readonly state: GameState; readonly stars: Stars }): number {
  if (stars === 0) return 0;
  const orders = state.scoreEvents.reduce((sum, event) => sum + ("count" in event ? event.count : 0), 0);
  const fixedInFirstCall = stars > 1 && state.part === 1;
  return (
    orders * POINTS_PER_ORDER +
    stars * POINTS_PER_STAR +
    (fixedInFirstCall ? POINTS_FOR_FIRST_CALL_FIX : 0) +
    (state.hints ? 0 : POINTS_FOR_HINTS_OFF)
  );
}

export const countPoints = (now: Now): number => pointsWith({ state: now.state, stars: countStars(now) });
