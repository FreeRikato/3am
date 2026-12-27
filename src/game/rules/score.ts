import { isFull } from "./disk";
import type { Now, Stars } from "./types";

const POINTS_PER_ORDER = 10;
const POINTS_FOR_NO_RISKY_MOVES = 5000;

export const hasWon = ({ state }: Now): boolean => !state.settings.debugLogging && !isFull(state);

export function countStars({ state }: Now): Stars {
  if (isFull(state)) return 0;
  if (state.settings.debugLogging) return 1;
  return state.scoreEvents.some((event) => event.kind === "evidence_lost") ? 2 : 3;
}

export function countPoints(now: Now): number {
  const { scoreEvents } = now.state;
  const orders = scoreEvents.reduce((sum, event) => sum + (event.kind === "orders_saved" ? event.count : 0), 0);
  const careful = countStars(now) > 0 && !scoreEvents.some((event) => event.kind === "risky_move");
  return orders * POINTS_PER_ORDER + (careful ? POINTS_FOR_NO_RISKY_MOVES : 0);
}
