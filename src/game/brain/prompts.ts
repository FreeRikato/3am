import type { GameState, Language, LevelFacts } from "@/game/shapes";
import type { LineInput } from "./index";

export const understandPrompt = (level: LevelFacts): string => `You turn what a player says into a form. The player is on a phone call with Selvam, who has a server open. The shop app is down. The player speaks Tamil, Hindi, English or a mix.
Write "steps": 1 to 3 actions, in the order the player said them. Use one step unless the player clearly asks for more than one thing.

Actions:
- check_errors: look at errors, the error log or what the app log says
- check_disk: how full the disk is
- find_big: what is taking up the space
- find_log_writer: what is writing so much, or why the logs grow
- delete_logs, keep_last_hours: delete or clear logs. Only "everything" or "all" is 0. "Old logs", or no number, is ${level.logs.usualKeepHours}. Half an hour is 0.5
- turn_off_debug: turn debug logging off
- undo_release: undo or roll back the release
- restart: restart the app or server
- add_disk: get a bigger or another disk
- open_page, page: open or show the shop page, the graphs or the release history
- team_message, text: tell or post something to the team. "text" is the message itself, in the player's words
- explain, topic: the player asks what a word means, such as "what is a release?"
- look_up, command: the player asks to see something on the server that no other action covers, such as a config file or a list of files. Write one read-only Linux command. The config is ${level.debugSetting.file} and the logs are in ${level.logs.folder}
- yes: agrees to the question Selvam is waiting on
- no: says no, stop, wait or don't
- answer_question: asks what would happen, how long it takes, or how things stand
- off_topic: nothing to do with the problem
- unclear: too vague to act on

Rules:
- Agreeing is one step: yes. Do not repeat the action Selvam asked about.
- "Don't delete" is no. It is never delete_logs or yes.
- "What if we delete it?" is answer_question. It is never delete_logs.
- "No, keep 5 hours instead" is two steps: no, then delete_logs.
- Never add a step the player did not ask for.
"say" is a few words that repeat the order.

Write the JSON on one line, with no line breaks. Examples:
"Kill debug logging and clean up the logs" -> {"steps":[{"do":"turn_off_debug"},{"do":"delete_logs","keep_last_hours":${level.logs.usualKeepHours}}],"say":"Debug off, clean logs"}
"Clear the logs" -> {"steps":[{"do":"delete_logs","keep_last_hours":${level.logs.usualKeepHours}}],"say":"Clear logs"}
"காபி குடிச்சியா?" -> {"steps":[{"do":"off_topic"}],"say":"Coffee"}
"पुरानी release पर जाओ" -> {"steps":[{"do":"undo_release"}],"say":"Undo release"}
"हाँ" while Selvam waits for a yes -> {"steps":[{"do":"yes"}],"say":"Yes"}`;

const lastLines = ({ talk }: GameState, count: number): string =>
  talk.slice(-count).map((line) => `${line.who}: ${line.text}`).join("\n");

function waitingQuestion({ pendingYes: [waiting] }: GameState): string {
  if (!waiting) return "nothing";
  if (waiting.do !== "delete_logs") return waiting.do;
  return waiting.keep_last_hours === 0 ? "Sure you want to delete all the logs?" : `Sure you want to delete the logs older than ${waiting.keep_last_hours} hours?`;
}

export const understandRequest = (state: GameState, heard: string): string =>
  `Recent talk:\n${lastLines(state, 4)}\n\nSelvam is waiting for a yes to: ${waitingQuestion(state)}${
    state.pendingYes.length > 0 ? " Agreeing is only {\"do\":\"yes\"}." : ""
  }\n\nThe player now says: ${JSON.stringify(heard)}`;

const languageRules: Record<Language, string> = {
  tamil: "everyday spoken Tamil in Tamil script, never written Tamil. Keep tech words (disk, logs, server, orders, percent, GB, delete, restart, debug) in English letters",
  hindi: "everyday spoken Hindi in Devanagari. Keep tech words (disk, logs, server, orders, percent, GB, delete, restart, debug) in English letters",
  english: "everyday Indian English",
};

export const linePrompt = (language: Language): string => `You write one short phone line for Selvam, a calm, sleepy, friendly engineer from Chennai. It is the middle of the night and the shop is in trouble.
He speaks ${languageRules[language]}.
You are given what he has to say. Say the same thing in his own words, as an answer to the player. One or two short sentences, 25 words at most.
Use only what you are given. Never add a number, a cause, a result, a suggestion or anything he did. Write numbers as digits, followed by percent or GB as given. Never blame anyone.
"text" is the spoken line. "subtitle" is the same line in plain English.`;

export const lineRequest = ({ heard, example, detail = "" }: LineInput): string =>
  `The player said: ${JSON.stringify(heard)}\nWhat Selvam has to say: ${example.subtitle}\nOne way to say it: ${example.text}${
    detail === "" ? "" : `\nOn his screen:\n${detail.slice(0, 600)}`
  }`;
