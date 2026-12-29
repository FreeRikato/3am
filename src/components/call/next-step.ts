import type { GameState } from "@/game/shapes";
import type { Words } from "@/levels/words";

type Step = { readonly why: string; readonly say: Words };

export const STEPS = {
  look: {
    why: "Maybe the shop's computer has no space left.",
    say: { english: "Selvam, how full is the disk?", tamil: "Selvam, disk எவ்வளவு full?", hindi: "Selvam, disk कितनी full है?" },
  },
  findBig: {
    why: "It's full, like a phone with no space left.",
    say: { english: "What is taking up the space?", tamil: "எது இவ்வளவு இடம் எடுக்குது?", hindi: "इतनी जगह कौन ले रहा है?" },
  },
  findCause: {
    why: "Logs are the app's diary. It writes too much.",
    say: { english: "What is writing so many logs?", tamil: "இவ்வளவு logs எது எழுதுது?", hindi: "इतने logs कौन लिख रहा है?" },
  },
  stopCause: {
    why: "Debug logging makes it write everything down.",
    say: { english: "Turn off debug logging", tamil: "Debug logging-ஐ off பண்ணு", hindi: "Debug logging बंद करो" },
  },
  makeSpace: {
    why: "The cause is off. Now make some space.",
    say: { english: "Delete the old logs", tamil: "பழைய logs-ஐ delete பண்ணு", hindi: "पुराने logs delete करो" },
  },
} as const satisfies Record<string, Step>;

export function nextStep({ part, done, disk, settings, scoreEvents }: GameState): Step {
  const did = (...looks: readonly GameState["done"][number]["do"][]) => done.some((one) => looks.includes(one.do));
  if (!settings.debugLogging) return STEPS.makeSpace;
  if (did("find_log_writer") || scoreEvents.some(({ kind }) => kind === "cause_found")) return STEPS.stopCause;
  if (part === 2 || did("find_big", "delete_logs")) return STEPS.findCause;
  return disk.logsGb + disk.otherGb >= disk.sizeGb && did("check_disk", "check_errors", "look_up") ? STEPS.findBig : STEPS.look;
}
