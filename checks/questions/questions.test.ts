import { describe, expect, test } from "vitest";
import { lineIsTrue } from "@/game/rules";
import type { Action, GameState } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { diskWithLogs, order, orderAndSayYes, keepFourHours, secondCallAt, stateWith } from "../helpers";
import { questionSchema } from "./question";
import { heldOutQuestions, questions } from "./questions";

const COUNT: Action = { do: "look_up", command: "grep -c ERROR /var/log/shop/app.log" };
const ask = (about: "problem" | "deleting" | "time" | "next_step"): Action => ({ do: "answer_question", about });

async function answerTo(action: Action, state: GameState = stateWith()) {
  const { told, events } = await order(state, action);
  const screen = events.find((event) => event.type === "screen");
  return { line: told?.facts.map((fact) => fact.subtitle).join(" ") ?? "", output: screen?.output ?? "" };
}

describe("engine", () => {
  test("every question is well formed, and the held-out ones are separate", () => {
    const all = [...questions, ...heldOutQuestions];
    for (const question of all) expect(questionSchema.safeParse(question).success, question.text).toBe(true);
    expect(new Set(all.map((one) => one.text)).size).toBe(all.length);
  });

  test("what is wrong is answered with what is broken, and nothing else", async () => {
    const { line } = await answerTo(ask("problem"));
    expect(line).toBe(level1.lines.problem_down.english);
    expect(line).not.toMatch(/logs|disk/);
  });

  test("each kind of question has its own answer", async () => {
    expect((await answerTo(ask("deleting"))).line).toBe(level1.lines.if_deleted.english);
    expect((await answerTo(ask("time"))).line).toBe(level1.lines.how_long.english);
    expect((await answerTo(ask("next_step"))).line).toBe(level1.lines.next_step.english);
    expect((await answerTo(ask("problem"), secondCallAt(70))).line).toMatch(/73 percent and climbing/);
    expect((await answerTo({ do: "explain", topic: "server" })).line).toMatch(/computer/);
  });

  test("a retry and an error are explained as themselves", async () => {
    expect((await answerTo({ do: "explain", topic: "retry" })).line).toBe(level1.lines.explain_retry.english);
    expect((await answerTo({ do: "explain", topic: "error" })).line).toBe(level1.lines.explain_error.english);
  });

  test("a count is said out loud, and it is the number on the screen", async () => {
    const { line, output } = await answerTo(COUNT);
    expect(Number(output)).toBeGreaterThan(10);
    expect(line).toBe(`The count is ${output}.`);
  });

  test("old errors stay in the log after the fix, so the count is not zero", async () => {
    const { state } = await orderAndSayYes(stateWith(), [{ do: "turn_off_debug" }, keepFourHours]);
    const { output } = await answerTo(COUNT, { ...state, outcome: null });
    expect(Number(output)).toBeGreaterThan(10);
    expect((await answerTo({ do: "check_errors" }, { ...state, outcome: null })).output).not.toMatch(/ERROR/);
  });

  test("a look up that finds nothing says so", async () => {
    expect((await answerTo({ do: "look_up", command: "cat /nothing.txt" })).line).toBe(level1.lines.look_up_nothing.english);
    expect((await answerTo({ do: "look_up", command: "grep banana /etc/shop/shop.conf" })).line).toBe(level1.lines.look_up_nothing.english);
  });

  test("a line may use what is on the screen, but not numbers that are not there", async () => {
    const { state, told } = await order(stateWith(), COUNT);
    if (!told) throw new Error("Nothing was told");
    const count = Number(/\n(\d+)/.exec(told.detail)?.[1]);
    const says = (subtitle: string) => lineIsTrue({ level: level1, state, told, heard: "", line: { text: subtitle, subtitle } });
    expect(says(`There are ${count} errors in the log.`)).toBe(true);
    expect(says(`There are ${count + 1} errors in the log.`)).toBe(false);
    expect(says("There are no errors in the log.")).toBe(false);
  });

  test("a number of errors is only believed when errors were counted", async () => {
    const { state, told } = await order(stateWith(), { do: "look_up", command: "grep -c . /var/log/shop/app.log" });
    if (!told) throw new Error("Nothing was told");
    const count = /\n(\d+)/.exec(told.detail)?.[1];
    const line = { text: `There are ${count} errors.`, subtitle: `There are ${count} errors.` };
    expect(lineIsTrue({ level: level1, state, told, heard: "", line })).toBe(false);
  });

  test("he may count the lines he can see", async () => {
    const { state, told } = await order(stateWith(), { do: "look_up", command: "ls /var/log/shop" });
    if (!told) throw new Error("Nothing was told");
    const says = (subtitle: string) => lineIsTrue({ level: level1, state, told, heard: "", line: { text: subtitle, subtitle } });
    expect(says("There are 8 files, app.log and 7 older ones.")).toBe(true);
    expect(says("There are 12 files.")).toBe(false);
  });

  test("trouble nobody mentioned is not made up", () => {
    const says = (subtitle: string, heard = "") =>
      lineIsTrue({ level: level1, state: stateWith(), told: { facts: [], ran: [] }, heard, line: { text: subtitle, subtitle } });
    for (const invented of ["The server is working very slowly.", "The database crashed.", "It ran out of memory."]) {
      expect(says(invented), invented).toBe(false);
    }
    expect(says("The database is not my part.", "Is the database okay?")).toBe(true);
  });

  test("a line that stops halfway, or talks about Selvam, is not used", () => {
    const state = stateWith();
    const says = (subtitle: string) =>
      lineIsTrue({ level: level1, state, told: { facts: [], ran: [] }, heard: "", line: { text: "Okay.", subtitle } });
    expect(says("They press Pay and get")).toBe(false);
    expect(says("Selvam says he can't tell yet.")).toBe(false);
    expect(says("I can't tell yet.")).toBe(true);
  });

  test("saying orders are not coming is true while they are down", () => {
    const line = { text: "That's why orders aren't coming.", subtitle: "That's why orders aren't coming." };
    const says = (state: GameState) => lineIsTrue({ level: level1, state, told: { facts: [], ran: [] }, heard: "", line });
    expect(says(stateWith())).toBe(true);
    expect(says(stateWith({ disk: diskWithLogs(90) }))).toBe(false);
  });

  test("the config can be explained once it is on the screen", async () => {
    const { state, told } = await order(stateWith(), { do: "look_up", command: "cat /etc/shop/shop.conf" });
    if (!told) throw new Error("Nothing was told");
    const line = { text: "The app is on port 8080, and debug logging is on.", subtitle: "The app is on port 8080, and debug logging is on." };
    expect(lineIsTrue({ level: level1, state, told, heard: "", line })).toBe(true);
    const later = { ...state, disk: diskWithLogs(90) };
    expect(lineIsTrue({ level: level1, state: later, told: { ...told, detail: "", ran: ["check_disk"] }, heard: "", line })).toBe(false);
  });
});
