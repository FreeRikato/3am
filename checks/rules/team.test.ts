import { describe, expect, test } from "vitest";
import { namedIn, takeTurn } from "@/game/rules";
import { pretendServer } from "@/game/server";
import { languageSchema, type Action, type GameState, type Teammate } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { deleteEverything, diskWithLogs, fillForm, keepFourHours, secondCallAt, stateWith } from "../helpers";

const { karthik, divya } = level1.team;
const down = stateWith();
const up = secondCallAt(70);
const waiting = stateWith({ turn: 1, pendingYes: [deleteEverything], talk: [{ who: "selvam", text: level1.lines.ask_delete_all.english }] });

async function say(heard: string, steps: Action | readonly Action[], state: GameState = down) {
  const form = fillForm(...[steps].flat());
  const { told, ...result } = await takeTurn({ level: level1, state, turn: state.turn + 1, heard, form, server: pretendServer, minutes: 2 });
  const facts = told?.facts ?? [];
  return { ...result, facts, said: facts.map(({ who, subtitle }) => `${who}: ${subtitle}`), speakers: [...new Set(facts.map(({ who }) => who))] };
}

const ask = (about: "customers" | "orders" | "client"): Action => ({ do: "ask_team", about });
const time: Action = { do: "answer_question", about: "time" };
const problem: Action = { do: "answer_question", about: "problem" };

describe("engine", () => {
  test.each<[string, Action, GameState, Teammate, string]>([
    ["What are customers seeing?", ask("customers"), down, "divya", "Something went wrong"],
    ["What are customers seeing?", ask("customers"), up, "divya", "resending"],
    ["Are orders coming in?", ask("orders"), down, "divya", divya.orders_down.english],
    ["Are orders coming in?", ask("orders"), up, "divya", divya.orders_up.english],
    ["What does the client say?", ask("client"), down, "karthik", karthik.client_down],
    ["What does the client say?", ask("client"), up, "karthik", karthik.client_up],
    ["How long will it take?", time, down, "karthik", karthik.how_long],
    ["Did you watch the match?", { do: "off_topic" }, down, "karthik", karthik.fix_first],
    ["How full is the disk?", { do: "check_disk" }, down, "selvam", "100 percent"],
    ["What's wrong?", problem, down, "selvam", level1.lines.problem_down.english],
    ["Mmm the thing", { do: "unclear" }, down, "selvam", level1.lines.unclear.english],
  ])("%j is answered by the one person whose topic it is", async (heard, action, state, who, words) => {
    const { speakers, facts } = await say(heard, action, state);
    expect(speakers).toEqual([who]);
    expect(facts[0]?.subtitle).toContain(words);
  });

  test.each<[string, Action, Teammate, string]>([
    ["Karthik, are you there?", { do: "unclear" }, "karthik", karthik.here],
    ["திவ்யா?", { do: "unclear" }, "divya", divya.here.english],
    ["Divya, what's wrong?", problem, "divya", "Something went wrong"],
    ["Karthik, what's happening?", problem, "karthik", karthik.client_down],
    ["कार्तिक, कितना टाइम लगेगा?", time, "karthik", karthik.how_long],
    ["Selvam, how long?", time, "selvam", level1.lines.how_long.english],
    ["Divya, coffee?", { do: "off_topic" }, "divya", divya.fix_first.english],
    ["Karthik, client என்ன சொல்றாங்க?", ask("customers"), "karthik", karthik.client_down],
    ["Client को क्या बोला?", ask("customers"), "karthik", karthik.client_down],
    ["Selvam, coffee?", { do: "off_topic" }, "selvam", level1.lines.off_topic.english],
  ])("%j names someone, and that person answers", async (heard, action, who, words) => {
    const { speakers, facts } = await say(heard, action);
    expect(speakers).toEqual([who]);
    expect(facts[0]?.subtitle).toContain(words);
  });

  test.each<[string, Action, Teammate, Teammate]>([
    ["Karthik, how full is the disk?", { do: "check_disk" }, "karthik", "selvam"],
    ["Divya, delete the old logs", keepFourHours, "divya", "selvam"],
    ["Divya, client என்ன சொல்றாங்க?", ask("client"), "divya", "karthik"],
    ["Selvam, are orders coming in?", ask("orders"), "selvam", "divya"],
    ["கார்த்திக், orders வருதா?", ask("orders"), "karthik", "divya"],
  ])("%j is handed over in a few words", async (heard, action, first, second) => {
    const { speakers, facts } = await say(heard, action);
    expect(speakers).toEqual([first, second]);
    expect(facts[0]?.subtitle.toLowerCase()).toContain(second);
    expect(facts[0]?.subtitle.split(" ").length).toBeLessThanOrEqual(6);
  });

  test("nobody hands over when the player also named the person who answers", async () => {
    for (const heard of ["Karthik को बोलना बंद करो, Selvam! तुरंत disk check करो", "Tell Karthik to wait, Selvam, and check the disk"]) {
      expect((await say(heard, { do: "check_disk" })).speakers).toEqual(["selvam"]);
    }
  });

  const topic = (name: "other" | "server"): Action => ({ do: "explain", topic: name });
  test.each<[string, Action, GameState, RegExp]>([
    ["Server-னா என்ன?", topic("other"), down, /computer/],
    ["What does df do?", topic("other"), down, /how full each disk is/],
    ["What do you mean by disk, is that the hard drive space?", topic("other"), down, /keeps its files/],
    ["What is Kubernetes?", topic("other"), down, /not sure/],
    ["अब क्या करें?", problem, down, /^Your call/],
    ["What should we do now?", problem, down, /^Your call/],
    ["How are things now?", ask("orders"), up, /73 percent and climbing/],
    ["Divya, how are things now?", ask("orders"), up, /^Yeah, orders are coming in/],
    ["Are orders coming in now?", ask("orders"), up, /^Yeah, orders are coming in/],
  ])("%j gets its own answer, even when the AI picks the nearest one", async (heard, action, state, words) => {
    expect((await say(heard, action, state)).facts[0]?.subtitle).toMatch(words);
  });

  test("names are heard in every script, and other words are not names", () => {
    for (const [heard, who] of [
      ["Kartik, tell me", "karthik"], ["Karthick?", "karthik"], ["கார்த்திக் சொல்லு", "karthik"], ["कार्तिक बोलो", "karthik"],
      ["Divya?", "divya"], ["திவ்யா", "divya"], ["दिव्या, बताओ", "divya"], ["Selvam check it", "selvam"], ["செல்வம்", "selvam"], ["सेल्वम", "selvam"],
      ["Selvam, ask Divya", "selvam"], ["divide the logs", null], ["Check the cart", null], ["Any errors?", null],
    ] as const) expect(namedIn(heard), heard).toBe(who);
  });

  test.each([
    "Yes, Karthik", "Karthik, yes", "Yes Divya, go ahead", "Divya, do it", "Karthik, yes, delete them", "ஆமா கார்த்திக்", "हाँ दिव्या, कर दो", "திவ்யா, சரி பண்ணு",
    "Yes, tell the client it's fixed", "Yes, tell the client", "ஆமா, client-கிட்ட சொல்லு", "हाँ, client को बोल दो", "Okay, tell the client we're on it",
  ])("%j is not said to Selvam, so nothing is deleted, whatever the brain says", async (heard) => {
    for (const steps of [[{ do: "yes" }], [deleteEverything], [{ do: "yes" }, deleteEverything], [{ do: "yes" }, ask("client")]] as const) {
      const { state, facts } = await say(heard, steps, waiting);
      expect(state.disk).toEqual(waiting.disk);
      expect(state.pendingYes).toEqual([deleteEverything]);
      expect(facts.at(-1)).toMatchObject({ who: "selvam", subtitle: expect.stringMatching(/\?$/) });
    }
  });

  test("a clear yes to the delete still counts when the player also mentions the client", async () => {
    const { state } = await say("Yes, delete them. And tell the client we're on it.", { do: "yes" }, waiting);
    expect(state.disk.logsGb).toBe(0);
  });

  test("asking Divya something while he waits gets her answer, then his reminder, and keeps the question", async () => {
    const { said, state } = await say("Divya, are orders coming in?", ask("orders"), waiting);
    expect(said).toEqual([`divya: ${divya.orders_down.english}`, `selvam: ${level1.lines.still_waiting.english}`]);
    expect(state.pendingYes).toEqual([deleteEverything]);
  });

  test("orders coming back and stopping again are Divya's to say", async () => {
    const cleared = await say("yes", { do: "yes" }, waiting);
    expect(cleared.said.at(-1)).toBe(`divya: ${divya.orders_back.english}`);
    expect(cleared.speakers).toEqual(["selvam", "divya"]);
    const lost = await say("Any errors?", { do: "check_errors" }, secondCallAt(98));
    expect(lost.said).toEqual([`divya: ${divya.orders_stopped.english}`]);
  });

  const moments = { down, up, waiting, "waiting with orders back": { ...waiting, disk: diskWithLogs(90) } };
  test.each(["and then", "Karthik,", "Divya,", "Selvam,"].flatMap((heard) => Object.entries(moments).map(([name, state]) => [heard, name, state] as const)))("%j while %s: at most two people speak, each once, and his question is always the last thing said", async (heard, _, state) => {
    const steps: readonly Action[] = [ask("customers"), ask("orders"), ask("client"), time, problem, { do: "check_disk" }, { do: "restart" }, keepFourHours, { do: "yes" }, { do: "off_topic" }];
    for (const one of steps) for (const two of steps) for (const three of steps) {
      const { facts, state: after } = await say(heard, [one, two, three], state);
      const turns = facts.map(({ who }) => who).filter((who, index, all) => who !== all[index - 1]);
      expect(turns.length, JSON.stringify([heard, one, two, three])).toBeLessThanOrEqual(2);
      expect(turns.length).toBe(new Set(turns).size);
      if (after.pendingYes.length > 0) expect(turns.at(-1)).toBe("selvam");
    }
  });

  test("Karthik's words are English, Divya's are Hindi, and Selvam's are the player's own language", async () => {
    for (const language of languageSchema.options) {
      const state = { ...down, language };
      expect((await say("client?", ask("client"), state)).facts[0]?.text).toBe(karthik.client_down);
      expect((await say("orders?", ask("orders"), state)).facts[0]?.text).toBe(divya.orders_down.hindi);
      expect((await say("logs?", { do: "check_errors" }, state)).facts[0]?.text).toBe(level1.lines.errors_full[language]);
    }
    for (const line of Object.values(karthik)) expect(line).not.toMatch(/[^\p{ASCII}]/u);
    for (const { hindi } of Object.values(divya)) expect(hindi).toMatch(/\p{Script=Devanagari}/u);
  });
});
