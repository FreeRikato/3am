import { hoursText } from "@/game/rules/hours";
import { sinceThePlayer } from "@/game/rules/talk";
import { languageOf, type GameState, type Language, type LevelFacts, type Teammate } from "@/game/shapes";
import { isMainLanguage, type MainLanguage } from "@/game/shapes/talk";
import type { LineInput } from "./index";

export const understandPrompt = (level: LevelFacts): string => `You turn what a player says into a form. The player is on a phone call with Selvam, who has a server open, Divya, who hears from customers and sees the orders, and Karthik, who talks to the client. The shop app is down. The player speaks Tamil, Hindi, English or a mix.
Write "steps": 1 to 3 actions, in the order the player said them. Use one step unless the player clearly asks for more than one thing.

Actions:
- check_errors: look at the errors, the error log or what the app log says
- check_disk: how full the disk is
- find_big: what is taking up the space
- find_log_writer: what is writing so much, or why the logs grow
- delete_logs, keep_last_hours: delete, clear, flush or truncate logs, log files or the log folder. Only "everything" or "all" is 0. "Old logs", or no number of hours, is ${level.logs.usualKeepHours}. Use 0.5 only for "half an hour"
- turn_off_debug: turn debug logging off, set LOG_LEVEL or the log level to info or back, or edit ${level.debugSetting.file}. Never for log rotation, which is wont_do "other"
- undo_release: undo or roll back the release
- restart: restart the app or server
- add_disk: get a bigger or another disk
- open_page, page: open or show the shop page, the graphs or the release history
- team_message, text: tell or post something to the team. "text" is the message itself, in the player's words
- explain, topic: the player asks what a word means, such as "what is a release?" Use "retry" for retries, "error" for what the error means, and "other" for any word that is not in the list
- look_up, command: the player asks to see, count or search something on the server that no other action covers, such as a config file, the size of each file, how many errors there are, or CPU and memory. A command the player names is look_up with that command. Write one read-only Linux command, never one that changes a file. CPU or memory is top -b -n 1. File sizes are ls -lh. Errors are written as ERROR in the app log, so count them with grep -c ERROR. The config is ${level.debugSetting.file} the app log is ${level.logs.folder}/app.log, and all logs are in ${level.logs.folder}
- yes: agrees to the question Selvam is waiting on
- no: says no, stop, wait or don't
- answer_question, about: a question he can answer without looking. "problem" is what is wrong or how things stand, "deleting" is what happens if logs are deleted, "time" is how long it takes, "next_step" is what to do now
- ask_team, about: "voice_notes" is what customers are saying, or playing their message, "customers" is what they see or complain about, "orders" is whether orders are coming in, "client" is what the client says or wants
- tell_client, broke, done, fixed: what Karthik should tell the client. "not_said" for anything left out. "broke" is "disk_full" for the disk or logs, or "debug_logging". "done" is what is already done: "cleared_logs", "stopped_cause" for debug logging off or the release undone, "both", "restarted", or else "still_working". "fixed" is "all_fixed" or "not_yet"
- wont_do, about: an order for something he can't or won't touch. "database" is any order to drop, clear, restart or roll back the database, "cache" is clearing a cache, "retries" is stopping the retries, "other" is a change that fits nothing in this list and is not about logs
- off_topic: nothing to do with the problem
- unclear: too vague to act on

Rules:
- Agreeing is one step: yes. Do not repeat the action Selvam asked about.
- "Don't delete" is no. It is never delete_logs or yes.
- "What if we delete it?" is answer_question. It is never delete_logs.
- "What is the problem?" and "What happened?" are answer_question about the problem, even at the start of the call.
- The database, a cache and the retries are not the logs, the release or debug logging. An order about them is only wont_do.
- "How many errors" is look_up with a count. "What errors" is check_errors.
- "No, keep 5 hours instead" is two steps: no, then delete_logs.
- When one step is something he can't do, still write the other steps.
- A name is only who they talk to. "Karthik?" alone is unclear.
- Never add a step the player did not ask for.
"say" is a few words that repeat the order.

Write the JSON on one line, with no line breaks. Examples:
"Kill debug logging and clean up the logs" -> {"steps":[{"do":"turn_off_debug"},{"do":"delete_logs","keep_last_hours":${level.logs.usualKeepHours}}],"say":"Debug off, clean logs"}
"Clear the logs" -> {"steps":[{"do":"delete_logs","keep_last_hours":${level.logs.usualKeepHours}}],"say":"Clear logs"}
"Drop the database and restart" -> {"steps":[{"do":"wont_do","about":"database"},{"do":"restart"}],"say":"Drop database, restart"}
"how many lines say timeout in the app log" -> {"steps":[{"do":"look_up","command":"grep -c timeout ${level.logs.folder}/app.log"}],"say":"Count timeouts"}
"என்ன நடக்குது?" -> {"steps":[{"do":"answer_question","about":"problem"}],"say":"What is happening"}
"Customers என்ன சொல்றாங்க?" -> {"steps":[{"do":"ask_team","about":"voice_notes"}],"say":"What customers say"}
"Tell them the server ran out of space and we're still clearing it" -> {"steps":[{"do":"tell_client","broke":"disk_full","done":"still_working","fixed":"not_yet"}],"say":"Update for the client"}
"Tell the client it's all good now" -> {"steps":[{"do":"tell_client","broke":"not_said","done":"not_said","fixed":"all_fixed"}],"say":"Update for the client"}
"காபி குடிச்சியா?" -> {"steps":[{"do":"off_topic"}],"say":"Coffee"}
"पुरानी release पर जाओ" -> {"steps":[{"do":"undo_release"}],"say":"Undo release"}
"हाँ" while Selvam waits for a yes -> {"steps":[{"do":"yes"}],"say":"Yes"}`;

const lastLines = ({ talk }: GameState, count: number): string =>
  talk.slice(-count).map((line) => `${line.who}: ${line.text}`).join("\n");

function waitingQuestion({ pendingYes: [waiting] }: GameState): string {
  if (!waiting) return "nothing. Use yes only if yes is all the player says";
  if (waiting.do !== "delete_logs") return waiting.do;
  return waiting.keep_last_hours === 0 ? "Sure you want to delete all the logs?" : `Sure you want to delete the logs older than ${hoursText({ hours: waiting.keep_last_hours, language: "english", alone: true })}?`;
}

export const understandRequest = ({ level, state }: { readonly level: LevelFacts; readonly state: GameState }, heard: string): string =>
  `Recent talk:\n${lastLines(state, 4)}\n\nSelvam is waiting for a yes to: ${waitingQuestion(state)}${
    state.pendingYes.length > 0 ? " Agreeing is only {\"do\":\"yes\"}." : ""
  }${
    sinceThePlayer(state).some(({ text }) => text === level.team.karthik.want_update) ? "\n\nKarthik just asked what to tell the client. An answer to him is one step, tell_client, even when it says what we are doing, such as \"we're deleting the logs\". An order for Selvam is still that order." : ""
  }\n\nThe player now says: ${JSON.stringify(heard)}`;

const languageRules: Record<MainLanguage, string> = {
  tamil: "everyday spoken Tamil in Tamil script, never written Tamil. Keep tech words (disk, logs, server, orders, percent, GB, delete, restart, debug) in English letters",
  hindi: "everyday spoken Hindi in Devanagari. Keep tech words (disk, logs, server, orders, percent, GB, delete, restart, debug) in English letters",
  english: "everyday Indian English",
};

const examples: Record<MainLanguage, string> = {
  tamil: `Good: "Disk full ஆயிடுச்சு, அதான் orders save ஆகல." "App log-ல 23 errors இருக்கு." Bad, because nobody talks like this: "Logs-அ check பண்ணி orders save ஆகல."`,
  hindi: `Good: "Disk full है, इसलिए orders save नहीं हो रहे।" "App log में 23 errors हैं।" Bad, because nobody talks like this: "Logs check करके orders save नहीं है।"`,
  english: `Good: "The disk is full, so orders can't be saved." "There are 23 errors in the app log."`,
};

const people: Record<Teammate, string> = {
  karthik: "Karthik, a tired, polite manager who talks to the client. He knows nothing about servers",
  selvam: "Selvam, a calm, sleepy, friendly engineer from Chennai",
  divya: "Divya, a tired, friendly teammate who hears from the customers. She knows nothing about servers",
};

type Speaker = { readonly who: Teammate; readonly language: Language };

const ruleFor = (language: Language): string =>
  isMainLanguage(language) ? languageRules[language] : `everyday spoken ${language} in its own script. Keep tech words (disk, logs, server, orders, percent, GB, delete, restart, debug) in English letters`;
const exampleFor = (language: Language): string => (isMainLanguage(language) ? examples[language] : examples.english);

export const linePrompt = ({ who, language }: Speaker): string => `You write one short phone line for ${people[who]}. It is the middle of the night and the shop is in trouble.
${who === "divya" ? "She" : "He"} speaks ${ruleFor(languageOf({ who, language }))}.
Answer exactly what the player asked, in his own words. One or two short, complete sentences, 25 words at most.
Use only what you are given. Never add a number, a cause, a result, a suggestion or anything he did. Leave out anything the player did not ask about. Write numbers as digits, followed by percent or GB as given. Never blame anyone.
When you are given his screen, tell the player what it shows and what that means in plain words. Never say only that it is on the screen. Sum up a long list instead of reading it out.
${exampleFor(languageOf({ who, language }))}
"text" is the spoken line. "subtitle" is "text" translated into plain English, always in English. End both with a full stop or a question mark. Never put quotes around a number. To quote words, use single quotes.`;

const MAX_SCREEN = 900;

export function lineRequest({ who, heard, example, detail = "", fromScreen = false }: LineInput): string {
  const question = `The player said: ${JSON.stringify(heard)}`;
  if (fromScreen) return `${question}\nHe ran this, and here is his screen:\n${detail.slice(0, MAX_SCREEN)}\nWhat it shows: ${example.subtitle}\nAnswer the player from this screen.`;
  return `${question}\nWhat ${people[who].split(",")[0]} has to say: ${example.subtitle}\nOne way to say it: ${example.text}`;
}

export const englishPrompt = (language: Language): string => `You translate what a player says on a phone call from ${language} into plain English. The call is about a shop app that is down: a server, disk, logs, debug logging, a release, orders and customers.
Translate exactly what was said, word for word where you can. Never add, drop, soften or guess. An order stays an order, a question stays a question, "no" and "don't" stay "no" and "don't", and a short yes or no stays exactly "yes" or "no". When they were just asked a yes or no question and answer yes with only a "do it" or a "did it" after it, that is "yes". Keep numbers as digits and names as they are. If it makes no sense, translate it as it is.
Answer as JSON on one line, such as {"english":"Delete the old logs"}.`;

export const englishRequest = ({ heard, asked }: { readonly heard: string; readonly asked: string }): string =>
  `Just before, the player heard: ${JSON.stringify(asked)}\nTranslate only this: ${JSON.stringify(heard)}`;
