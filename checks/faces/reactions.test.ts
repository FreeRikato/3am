import { describe, expect, test } from "vitest";
import { restingHands } from "@/components/call/hands";
import { randomFrom } from "@/components/call/random";
import { createActor } from "@/components/faces/actor";
import { factsOf } from "@/components/faces/facts";
import { feel, moodOf, onPickingUp, reactionTo, settle, shownMood, TEAM, unmoved, wakeUp, whileQuiet, type Moment, type Reaction, type Why } from "@/components/faces/feelings";
import { LOOKS, lookOf, type Mood } from "@/components/faces/moods";
import type { GameState } from "@/game/shapes";
import { deleteEverything, diskWithLogs, keepFourHours, order, orderAndSayYes, secondCallAt, stateWith } from "../helpers";

const quiet: Moment = { status: "yourTurn", state: stateWith(), screens: [], hands: restingHands, problem: null };
const moment = (state: GameState | null, changes: Partial<Moment> = {}): Moment => ({ ...quiet, state, ...changes });
const between = (before: GameState, now: GameState) => reactionTo(moment(before), moment(now));
const everyMood = Object.keys(LOOKS).filter((mood): mood is Mood => mood in LOOKS);
const differentFaces = (reaction: Reaction | null) => new Set(TEAM.map((who) => reaction?.moods[who])).size;
const up = stateWith({ disk: diskWithLogs(20) });

async function played() {
  const start = stateWith();
  const looked = (await order(start, { do: "find_big" })).state;
  const found = (await order(looked, { do: "find_log_writer" })).state;
  const stopped = (await order(found, { do: "turn_off_debug" })).state;
  const asked = (await order(stopped, keepFourHours)).state;
  const refused = (await order(asked, { do: "no" })).state;
  const won = (await order(asked, { do: "yes" })).state;
  const wipeAsked = (await order(start, deleteEverything)).state;
  const wipeRefused = (await order(wipeAsked, { do: "no" })).state;
  const wiped = (await order(wipeAsked, { do: "yes" })).state;
  const keptOnly = (await orderAndSayYes(start, keepFourHours)).state;
  const restarted = (await order(start, { do: "restart" })).state;
  const joked = (await order(start, { do: "off_topic" })).state;
  return { start, looked, found, stopped, asked, refused, won, wipeAsked, wipeRefused, wiped, keptOnly, restarted, joked };
}

describe("engine", () => {
  test("each real moment of a played call gets its own reaction, never three identical faces", async () => {
    const game = await played();
    const moments: readonly (readonly [Why, Reaction | null])[] = [
      ["clue", between(game.start, game.looked)],
      ["cause_found", between(game.looked, game.found)],
      ["cause_off", between(game.found, game.stopped)],
      ["said_no", between(game.asked, game.refused)],
      ["won", between(game.asked, game.won)],
      ["asks_to_wipe", between(game.start, game.wipeAsked)],
      ["said_no", between(game.wipeAsked, game.wipeRefused)],
      ["wiped", between(game.wipeAsked, game.wiped)],
      ["orders_back", between(game.start, game.keptOnly)],
      ["no_luck", between(game.start, game.restarted)],
      ["off_topic", between(game.start, game.joked)],
      ["orders_stopped", between(up, stateWith())],
      ["lost", between(secondCallAt(95), stateWith({ part: 2, outcome: "lost" }))],
      ["rings_again", onPickingUp(moment(secondCallAt(90)))],
      ["problem", reactionTo(quiet, { ...quiet, problem: "The line broke up." })],
      ["starts_talking", reactionTo(quiet, { ...quiet, status: "listening" })],
    ];
    for (const [why, reaction] of moments) {
      expect(reaction?.why).toBe(why);
      expect(differentFaces(reaction), why).toBeGreaterThan(1);
    }
    expect(between(game.asked, game.won)?.moods).toEqual({ selvam: "proud", karthik: "laugh", divya: "celebrate" });
    expect(between(game.wipeAsked, game.wiped)?.moods.selvam).toBe("facepalm");
  });

  test("logs kept while orders already come in is good news too", () => {
    const before = stateWith({ part: 2, disk: diskWithLogs(20), pendingYes: [keepFourHours] });
    const after = { ...before, pendingYes: [], done: [{ turn: 1, do: "delete_logs" as const }] };
    expect(between(before, after)).toMatchObject({ why: "kept_logs", moods: { selvam: "proud", karthik: "phew" } });
  });

  test("a full disk makes all three jump, each with their own face", () => {
    const faces = TEAM.map((who) => JSON.stringify(lookOf(who, "shock")));
    expect(new Set(faces).size).toBe(3);
  });

  test("the disk falling from 100% is no shock", () => {
    const emptied = { command: "find old logs", output: "disk 100% → 62% → 45%\ndone" };
    expect(reactionTo(quiet, { ...quiet, screens: [emptied] })).toBeNull();
  });

  test("whoever is named looks up, and the others keep what they were doing", () => {
    const named = (heard: string) => reactionTo(quiet, { ...quiet, status: "thinking", heard })?.moods;
    expect(named("Divya, are customers angry?")).toEqual({ divya: "eager" });
    expect(named("செல்வம், disk எவ்வளவு full?")).toEqual({ selvam: "eager" });
    expect(named("कार्तिक, client को बताओ")).toEqual({ karthik: "eager" });
    expect(named("How full is the disk?")).toBeUndefined();
    const same = { ...quiet, heard: "Divya?" };
    expect(reactionTo(same, { ...same, status: "speaking" })).toBeNull();
  });

  test("they yawn only while nothing happens, and never over someone's voice", () => {
    const first = whileQuiet(0, quiet);
    expect(first?.moods).toEqual({ divya: "yawn" });
    expect(shownMood("divya", { now: quiet, speaker: null, reaction: first })).toBe("yawn");
    expect(shownMood("divya", { now: { ...quiet, status: "speaking" }, speaker: "karthik", reaction: first })).toBe("listen");
    expect(whileQuiet(0, { ...quiet, status: "listening" })).toBeNull();
    expect(whileQuiet(0, { ...quiet, problem: "The line broke up." })).toBeNull();
    const waiting = moment(stateWith({ pendingYes: [deleteEverything] }));
    for (const times of [0, 1, 2, 3, 4, 5]) {
      expect(Object.values(whileQuiet(times, waiting)?.moods ?? {})).not.toContain("yawn");
      expect(whileQuiet(times, quiet)?.moods).not.toEqual(whileQuiet(times + 1, quiet)?.moods);
    }
  });

  test("the speaker always talks with an open face", () => {
    const now = { ...quiet, status: "speaking" as const };
    for (const mood of ["facepalm", "yawn", "phew"] as const) {
      const reaction: Reaction = { why: "wiped", moods: { selvam: mood, divya: mood }, milliseconds: 1000 };
      expect(shownMood("selvam", { now, speaker: "selvam", reaction })).toBe("talk");
      expect(shownMood("divya", { now, speaker: "selvam", reaction })).toBe(mood);
    }
  });

  test("no face is shown twice in a row, and a small moment never cuts a big one short", () => {
    const problem = reactionTo(quiet, { ...quiet, problem: "The line broke up." });
    const talking = reactionTo(quiet, { ...quiet, status: "listening" });
    const idle = whileQuiet(0, quiet);
    if (!problem || !talking || !idle) throw new Error("a reaction is missing");
    const once = feel(unmoved, problem);
    const twice = feel(settle(once), problem);
    for (const who of TEAM) expect(twice.shown?.moods[who]).not.toBe(once.shown?.moods[who]);
    expect(feel(once, talking).shown).toBe(once.shown);
    expect(feel(settle(once), talking).shown?.why).toBe("starts_talking");
    expect(wakeUp(feel(unmoved, idle)).shown).toBeNull();
    expect(wakeUp(once)).toBe(once);
  });

  test("the second ring worries them only when it really rings, not after going back in time", () => {
    const second = secondCallAt(90);
    expect(onPickingUp(moment(second))?.moods).toEqual({ selvam: "facepalm", karthik: "panic", divya: "sad" });
    expect(onPickingUp(moment({ ...up, outcome: "second_call" }))?.why).toBe("rings_again");
    expect(onPickingUp(moment({ ...second, rewoundFrom: { callId: "old", turn: second.turn + 1 } }))).toBeNull();
    expect(onPickingUp(quiet)).toBeNull();
    expect(moodOf("karthik", moment(second), null)).toBe("worried");
    expect(moodOf("divya", moment(second), null)).not.toBe("happy");
  });

  test("while he waits for a yes to delete everything, nobody looks happy", () => {
    const waiting = moment(stateWith({ disk: diskWithLogs(20), pendingYes: [deleteEverything] }));
    expect(TEAM.map((who) => moodOf(who, waiting, null))).toEqual(["suspicious", "nervous", "confused"]);
  });

  test("a level with other fields never breaks the faces, and leaves them calm", () => {
    const strange: readonly object[] = [
      {},
      { ...stateWith(), disk: undefined, settings: undefined, levelId: "level-2", connections: { open: 100 } },
      { ...stateWith(), settings: null, levelId: "level-3", disk: { tables: 4 }, pendingYes: [{ do: "refund" }, null, 7], done: "none", scoreEvents: [{}] },
      { levelId: "level-2", disk: { sizeGb: 200, logsGb: 10, otherGb: 20 } },
      [],
    ];
    for (const state of strange) {
      const facts = factsOf(state);
      expect(facts.shop).toBe("unknown");
      expect(factsOf({ ...state, turn: 3 }).did).toEqual([]);
    }
    const other = { ...stateWith({ disk: diskWithLogs(20) }), levelId: "level-2" };
    for (const who of TEAM) expect(moodOf(who, moment(other), null)).toBe("calm");
    const fixed = { ...other, scoreEvents: [{ kind: "app_back" as const, turn: 2 }] };
    expect(between(other, fixed)?.why).toBe("orders_back");
    expect(moodOf("divya", moment(fixed), null)).toBe("happy");
  });

  test.each(everyMood)("%s holds one still pose with reduced motion, hands and all", (mood) => {
    for (const who of TEAM) {
      const act = createActor(who, randomFrom(9));
      const poses = Array.from({ length: 300 }, (_, frame) => act(frame * 33, { mood, isSpeaking: false, loudness: 0 }, true));
      expect(new Set(poses.map((pose) => JSON.stringify(pose))).size).toBe(1);
    }
  });

  test.each(everyMood)("%s keeps the mouth moving with the voice", (mood) => {
    const act = createActor("karthik", randomFrom(4));
    const mouths = new Set(Array.from({ length: 200 }, (_, frame) => act(frame * 33, { mood, isSpeaking: true, loudness: 0.6 }).mouth));
    expect(mouths.size).toBeGreaterThanOrEqual(3);
  });
});
