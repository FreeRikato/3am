import type { Action, Language, LineId, SpokenLine } from "@/game/shapes";
import { diskPercent, isFull, wholeGb } from "./disk";
import { hoursText } from "./hours";
import { answerFromScreen } from "./look-up";
import type { Now } from "./types";

export type Blanks = { readonly hours?: number; readonly count?: number; readonly gb?: number; readonly name?: string };

export function sayLine({ level, state }: Now, id: LineId, { hours = 0, count = 0, gb = 0, name = "" }: Blanks = {}): SpokenLine {
  const { free, logs, size } = wholeGb(state);
  const values: Record<string, string | number> = { percent: diskPercent(state), free, logs, size, count, gb, name };
  const fill = (text: string, language: Language) =>
    text
      .replaceAll("{hours}", hoursText({ hours, language }))
      .replaceAll("{hours_alone}", hoursText({ hours, language, alone: true }))
      .replace(/\{(\w+)\}/g, (whole, blank: string) => String(values[blank] ?? whole));
  const words = level.lines[id];
  return { text: fill(words[state.language], state.language), subtitle: fill(words.english, "english") };
}

type AfterStep = Now & { readonly before: Now["state"]; readonly action: Action; readonly refused: boolean; readonly command: string; readonly output: string };

function diskLine(state: Now["state"]): LineId {
  if (isFull(state)) return "disk_full";
  return state.part === 2 && state.settings.debugLogging ? "disk_climbing" : "disk_now";
}

function pageLine(page: string, full: boolean, undone: boolean): LineId {
  if (page === "shop") return full ? "page_shop_down" : "page_shop_up";
  if (page === "graphs") return "page_graphs";
  return undone ? "page_releases_undone" : "page_releases";
}

const MISSING = /No such file or directory|cannot access|could not be found/;

function refusedLine({ level, state }: Now): LineId {
  const lastSaid = state.talk.findLast((line) => line.who === "selvam")?.text ?? "";
  return lastSaid.includes(level.lines.look_up_refused[state.language]) ? "look_up_refused_again" : "look_up_refused";
}

function lookUpLine(now: Now, command: string, output: string): SpokenLine {
  const found = output.split("\n").filter((line) => !MISSING.test(line)).join("\n");
  if (found.trim() === "") return sayLine(now, "look_up_nothing");
  if (/\d+% \/$/m.test(found)) return sayLine(now, diskLine(now.state));
  const { id, blanks } = answerFromScreen(command, found);
  return sayLine(now, id, blanks);
}

function answerLine(about: "problem" | "deleting" | "time" | "next_step", state: Now["state"]): LineId {
  if (about === "deleting") return "if_deleted";
  if (about === "time") return "how_long";
  if (about === "next_step") return "next_step";
  if (isFull(state)) return "problem_down";
  return state.settings.debugLogging ? "problem_climbing" : "problem_up";
}

function writerLine({ settings, scoreEvents }: Now["state"]): LineId {
  if (!settings.debugLogging) return "writer_quiet";
  const lost = scoreEvents.some((event) => event.kind === "evidence_lost");
  return lost ? "writer_debug_no_history" : "writer_debug";
}

function deleteLine(before: Now["state"], after: Now["state"], hours: number): LineId {
  if (hours === 0) return "deleted_all";
  return after.disk.logsGb < before.disk.logsGb ? "deleted_some" : "deleted_none";
}

export function lineForStep({ level, state, before, action, refused, command, output }: AfterStep): SpokenLine {
  const full = isFull(state);
  const say = (id: LineId, blanks?: Blanks) => sayLine({ level, state }, id, blanks);
  switch (action.do) {
    case "check_errors":
      return say(full ? "errors_full" : "errors_none");
    case "check_disk":
      return say(diskLine(state));
    case "find_big":
      return say("biggest");
    case "find_log_writer":
      return say(writerLine(state));
    case "delete_logs":
      return say(deleteLine(before, state, action.keep_last_hours), { hours: action.keep_last_hours });
    case "turn_off_debug":
      return say(before.settings.debugLogging ? "debug_off" : "debug_already_off");
    case "undo_release":
      return say(before.settings.releaseUndone ? "release_already_undone" : "release_undone");
    case "restart":
      return say(full ? "restarted_full" : "restarted_ok");
    case "open_page":
      return say(pageLine(action.page, full, state.settings.releaseUndone));
    case "look_up":
      if (refused) return say(refusedLine({ level, state }));
      return lookUpLine({ level, state }, command, output);
    case "team_message":
      return say("message_sent");
    case "explain":
      return say(`explain_${action.topic}`);
    case "answer_question":
      return say(answerLine(action.about, state));
    case "wont_do":
      return say(`wont_do_${action.about}`);
    case "add_disk":
    case "off_topic":
    case "unclear":
      return say(action.do);
    case "yes":
      return say("nothing_waiting");
    case "no":
      return say("nothing_to_stop");
    default:
      return assertNever(action);
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled action: ${JSON.stringify(value)}`);
}
