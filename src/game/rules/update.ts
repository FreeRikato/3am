import type { Action, GameState, KarthikLineId } from "@/game/shapes";
import { isFull } from "./disk";
import { LOOKS } from "./review";
import { hasWon } from "./score";
import type { Now } from "./types";

export type Update = Extract<Action, { do: "tell_client" }>;
type Judged = { readonly clear: boolean; readonly tooEarly: boolean; readonly line: KarthikLineId };

const LOOKS_BEFORE_ASKING = 2;
const TOO_BUSY_AT = 0.85;

export function judgeUpdate(now: Now, { broke, done, fixed }: Update): Judged {
  const { state } = now;
  const isFixed = hasWon(now);
  const cleared = state.scoreEvents.some(({ kind }) => kind === "app_back");
  const stopped = !state.settings.debugLogging;
  const isTrue: Record<Update["done"], boolean> = {
    cleared_logs: cleared,
    stopped_cause: stopped,
    both: cleared && stopped,
    restarted: state.done.some((step) => step.do === "restart"),
    still_working: !isFixed,
    not_said: false,
  };
  if (fixed === "all_fixed" && !isFixed) return { clear: false, tooEarly: true, line: "update_fixed" };
  if (done !== "not_said" && !isTrue[done]) return { clear: false, tooEarly: false, line: "update_unsure" };
  const saysHowItStands = isFixed ? fixed === "all_fixed" : fixed === "not_yet" || done === "still_working";
  const clear = (broke === "disk_full" || broke === "debug_logging") && isTrue[done] && saysHowItStands;
  return { clear, tooEarly: false, line: clear ? "update_clear" : "update_vague" };
}

export function wantsUpdate({ state }: Now, ran: readonly Action["do"][]): boolean {
  const { update, done, disk, part, outcome, pendingYes, offered } = state;
  if (update.asked || update.told.length > 0 || outcome !== null || pendingYes.length > 0 || offered) return false;
  if (!ran.some((name) => LOOKS.includes(name))) return false;
  if (part === 2) return !isFull(state) && (disk.logsGb + disk.otherGb) / disk.sizeGb < TOO_BUSY_AT;
  return new Set(done.filter((step) => LOOKS.includes(step.do)).map((step) => step.turn)).size >= LOOKS_BEFORE_ASKING;
}

export const withUpdate = (now: Now, step: Update): GameState => {
  const { clear, tooEarly } = judgeUpdate(now, step);
  const { update, turn } = now.state;
  return { ...now.state, update: { ...update, told: [...update.told, { turn, clear, tooEarly }] } };
};
