import type { CallView } from "@/components/call/session";
import { isFull } from "@/game/rules/disk";
import type { Speaker, Teammate } from "@/game/shapes";
import type { Mood } from "./moods";

export const TEAM = ["selvam", "karthik", "divya"] as const satisfies readonly Teammate[];
export type Moment = Pick<CallView, "status" | "state" | "screens" | "hands" | "problem">;
export type Reaction = { readonly moods: Readonly<Record<Teammate, Mood>>; readonly milliseconds: number };

const everyone = (mood: Mood): Reaction["moods"] => ({ selvam: mood, karthik: mood, divya: mood });
const showsFullDisk = ({ screens }: Moment) => screens.some(({ output, isRunning }) => !isRunning && /\b100%/.test(output));
const isDown = ({ state }: Moment) => state !== null && isFull(state);
const wantsItAllGone = ({ state }: Moment) => state?.pendingYes.some((step) => step.do === "delete_logs" && step.keep_last_hours === 0) ?? false;

export function reactionTo(before: Moment, now: Moment): Reaction | null {
  if (before.state && now.state && isDown(before) && !isDown(now)) return { moods: everyone("cheer"), milliseconds: 3400 };
  if (before.state && now.state && !isDown(before) && isDown(now)) return { moods: everyone("shock"), milliseconds: 2200 };
  if (!wantsItAllGone(before) && wantsItAllGone(now)) return { moods: everyone("panic"), milliseconds: 2800 };
  if (!showsFullDisk(before) && showsFullDisk(now)) return { moods: everyone("shock"), milliseconds: 1900 };
  if (!before.problem && now.problem) return { moods: everyone("confused"), milliseconds: 1800 };
  return null;
}

export function moodOf(who: Teammate, now: Moment, speaker: Speaker | null): Mood {
  if (speaker === who) return "talk";
  if (speaker !== null || now.status === "listening") return who === "karthik" && isDown(now) ? "worried" : "listen";
  if (who === "selvam" && (now.hands.typing || now.screens.some(({ isRunning }) => isRunning))) return "type";
  if (now.status === "thinking") return who === "selvam" ? "think" : "listen";
  if (now.state && !isDown(now)) return "happy";
  if (now.state?.pendingYes.length) return who === "karthik" ? "worried" : "confused";
  return who === "karthik" ? "worried" : "calm";
}
