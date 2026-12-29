import type { Action, BrainForm } from "@/game/shapes";
import type { Brain } from "./index";

export function createFakeBrain(answers: Readonly<Record<string, BrainForm>>): Brain {
  const known = new Map(Object.entries(answers));
  return {
    understand: async ({ heard }) => known.get(heard) ?? { steps: [{ do: "unclear" }], say: "Say that again?" },
    writeLine: async ({ example }) => example,
    inEnglish: async ({ heard }) => heard,
  };
}

const pick = <T extends string>(heard: string, choices: readonly (readonly [RegExp, T])[], otherwise: T): T =>
  choices.find(([words]) => words.test(heard))?.[1] ?? otherwise;

const updateIn = (heard: string): Action => ({
  do: "tell_client",
  broke: pick(heard, [[/debug/, "debug_logging"], [/disk|logs|space|full/, "disk_full"]], "not_said"),
  done: pick(heard, [[/cleared|deleted/, "cleared_logs"], [/debug.*off/, "stopped_cause"], [/restarted/, "restarted"], [/working|clearing|on it/, "still_working"]], "not_said"),
  fixed: pick(heard, [[/\bnot\b|n't|yet/, "not_yet"], [/fixed/, "all_fixed"]], "not_said"),
});

const keywords: readonly (readonly [RegExp, (heard: string) => Action])[] = [
  [/\btell (the )?client/, updateIn],
  [/customers?.*saying|voice notes?/, () => ({ do: "ask_team", about: "voice_notes" })],
  [/\b(customers?|complain\w*)\b/, () => ({ do: "ask_team", about: "customers" })],
  [/orders? .*(coming|back|working)|(any|new) orders/, () => ({ do: "ask_team", about: "orders" })],
  [/\bclient\b/, () => ({ do: "ask_team", about: "client" })],
  [/\b(cpu|memory|top)\b/, () => ({ do: "look_up", command: "top -b -n 1" })],
  [/how many errors/, () => ({ do: "look_up", command: "grep -c ERROR /var/log/shop/app.log" })],
  [/what (would|if|happens)/, () => ({ do: "answer_question", about: "deleting" })],
  [/how long/, () => ({ do: "answer_question", about: "time" })],
  [/what('s| is) (wrong|the problem|happening|broken)/, () => ({ do: "answer_question", about: "problem" })],
  [/what (should|do|can) (we|i|you)/, () => ({ do: "answer_question", about: "next_step" })],
  [/^(no|don'?t|stop|wait)\b/, () => ({ do: "no" })],
  [/^(yes|yeah|ok|okay|sure|go ahead|do it)\b/, () => ({ do: "yes" })],
  [/^(run|look up) /, (heard) => ({ do: "look_up", command: heard.replace(/^(run|look up) /, "") })],
  [/^tell (the )?team /, (heard) => ({ do: "team_message", text: heard.replace(/^tell (the )?team /, "") })],
  [/database|cache|retr(y|ies)/, (heard) => ({ do: "wont_do", about: heard.includes("database") ? "database" : heard.includes("cache") ? "cache" : "retries" })],
  [/what('s| is) (a )?(release|debug)/, (heard) => ({ do: "explain", topic: heard.includes("release") ? "release" : "debug_logging" })],
  [/debug.*off|off.*debug|turn it off/, () => ({ do: "turn_off_debug" })],
  [/undo|roll ?back/, () => ({ do: "undo_release" })],
  [/delete|clear|clean/, (heard) => ({ do: "delete_logs", keep_last_hours: hoursIn(heard) })],
  [/writing|why.*(grow|climb|log)/, () => ({ do: "find_log_writer" })],
  [/space|big/, () => ({ do: "find_big" })],
  [/graph/, () => ({ do: "open_page", page: "graphs" })],
  [/release/, () => ({ do: "open_page", page: "releases" })],
  [/shop|page/, () => ({ do: "open_page", page: "shop" })],
  [/error|log/, () => ({ do: "check_errors" })],
  [/more disk|bigger/, () => ({ do: "add_disk" })],
  [/disk/, () => ({ do: "check_disk" })],
  [/restart|reboot/, () => ({ do: "restart" })],
];

function hoursIn(heard: string): number {
  if (/everything|all/.test(heard)) return 0;
  return Number(/(\d+(\.\d+)?)\s*h/.exec(heard)?.[1] ?? 4);
}

function guess(part: string, onlyOrders: boolean): Action {
  const guesses = keywords.filter(([words]) => words.test(part)).map(([, action]) => action(part));
  return guesses.find((action) => !onlyOrders || action.do !== "yes") ?? { do: "unclear" };
}

export const keywordBrain: Brain = {
  understand: async ({ heard, onlyOrders = false }) => {
    const parts = heard.toLowerCase().split(/,? (?:and )?then /).map((part) => part.trim()).filter(Boolean).slice(0, 3);
    const steps = (parts.length > 0 ? parts : [""]).map((part) => guess(part, onlyOrders));
    return { steps, say: heard || "unclear" };
  },
  writeLine: async ({ example }) => example,
  inEnglish: async ({ heard }) => heard,
};
