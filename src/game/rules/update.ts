import type { Action, GameState, KarthikLineId } from "@/game/shapes";
import { isFull } from "./disk";
import { isNamed } from "./names";
import { LOOKS } from "./review";
import { hasWon } from "./score";
import { sinceThePlayer } from "./talk";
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

const ORDERS_A_DELETE =
  /((^|[.,;!?।]|\b(then|and)\b) *(please )?(delete|clear|clean|remove|wipe)\b(?! *[\p{Script=Tamil}\p{Script=Devanagari}]))|(delete|clear|clean|remove|டெலிட்) *(பண்ணு|பண்ணிடு)|அழிச்சிடு|(delete|clear|clean|remove|साफ|डिलीट) *(करो|कर दो)|हटाओ|हटा दो|मिटाओ|मिटा दो/iu;
const DOING_IT_NOW = /\b(clear|delet|remov|turn|free|clean)ing\b|(பண்ணிட்டு|அழிச்சிட்டு|எடுத்துட்டு) இருக்|(कर|हटा|मिटा) रहे|(कर|हटा|मिटा) रहा/i;

const NOT_OVER = /\bnot\b|n't|\b(yet|still)\b|இன்னும்|अभी/i;

export function keepToTheUpdate({ level, state }: Now, heard: string, steps: readonly Action[]): readonly Action[] {
  if (!steps.some((step) => step.do === "tell_client")) {
    const heAsked = sinceThePlayer(state).some(({ text }) => text === level.team.karthik.want_update);
    if (!heAsked || !DOING_IT_NOW.test(heard) || ORDERS_A_DELETE.test(heard)) return steps;
    const answer: Update = { do: "tell_client", broke: "disk_full", done: "still_working", fixed: NOT_OVER.test(heard) ? "not_yet" : "not_said" };
    return steps.map((step) => (step.do === "delete_logs" ? answer : step));
  }
  const settled = steps.map((step) => (step.do === "tell_client" && step.done !== "not_said" && DOING_IT_NOW.test(heard) ? { ...step, done: "still_working" as const } : step));
  return ORDERS_A_DELETE.test(heard) || isNamed(heard, "selvam") ? settled : settled.filter((step) => step.do !== "delete_logs");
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
