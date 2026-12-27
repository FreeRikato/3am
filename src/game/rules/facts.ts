import type { Action, Language, LineId, Teammate } from "@/game/shapes";
import { diskPercent, isFull, wholeGb } from "./disk";
import { hoursText } from "./hours";
import { answerFromScreen } from "./look-up";
import { answerFromTeam, sayDivya, sayKarthik } from "./team";
import type { Now, Said } from "./types";

export type Blanks = { readonly hours?: number; readonly count?: number; readonly gb?: number; readonly name?: string };

function stoppedAt({ startsAt, ordersStoppedMinutesBefore }: Now["level"]): string {
  const [hours = 0, minutes = 0] = startsAt.split(":").map(Number);
  const minute = hours * 60 + minutes - ordersStoppedMinutesBefore;
  return `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, "0")}`;
}

export function fillBlanks({ level, state }: Now, text: string, language: Language, { hours = 0, count = 0, gb = 0, name = "" }: Blanks = {}): string {
  const { free, logs, size } = wholeGb(state);
  const values: Record<string, string | number> = { percent: diskPercent(state), free, logs, size, count, gb, name, since: stoppedAt(level) };
  return text
    .replaceAll("{hours}", hoursText({ hours, language }))
    .replaceAll("{hours_alone}", hoursText({ hours, language, alone: true }))
    .replace(/\{(\w+)\}/g, (whole, blank: string) => String(values[blank] ?? whole));
}

export function sayLine(now: Now, id: LineId, blanks?: Blanks): Said {
  const words = now.level.lines[id];
  const { language } = now.state;
  return { who: "selvam", spokenIn: language, text: fillBlanks(now, words[language], language, blanks), subtitle: fillBlanks(now, words.english, "english", blanks) };
}

type AfterStep = Now & { readonly named: Teammate | null; readonly before: Now["state"]; readonly action: Action; readonly refused: boolean; readonly command: string; readonly output: string };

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

function lookUpLine(now: Now, command: string, output: string): Said {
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

export function lineForStep({ level, state, named, before, action, refused, command, output }: AfterStep): Said {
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
    case "ask_team":
    case "tell_client":
      return answerFromTeam({ level, state }, action);
    case "answer_question":
      if (action.about === "time" && named !== "selvam") return sayKarthik({ level, state }, "how_long");
      return say(answerLine(action.about, state));
    case "wont_do":
      return say(`wont_do_${action.about}`);
    case "add_disk":
      return say("add_disk");
    case "off_topic":
      if (named === "selvam") return say("off_topic");
      return named === "divya" ? sayDivya({ level, state }, "fix_first") : sayKarthik({ level, state }, "fix_first");
    case "unclear":
      if (named === "karthik") return sayKarthik({ level, state }, "here");
      return named === "divya" ? sayDivya({ level, state }, "here") : say("unclear");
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
