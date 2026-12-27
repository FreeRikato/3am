import { describe, expect, test } from "vitest";
import { giveHint, giveNudge, startCall, startSecondCall } from "@/game/rules";
import { languageSchema, type GameState, type Language } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { deleteEverything, keepFourHours, order, orderAndSayYes, secondCallAt, stateWith } from "../helpers";

const { karthik, divya } = level1.team;
const level = level1;
const start = (language: Language = "english") => startCall({ level, callId: "call-1", language, hints: true });
const said = ({ talk }: Pick<GameState, "talk">, count = 2) => talk.slice(-count).map(({ who, subtitle }) => `${who}: ${subtitle}`);
const told = async (result: ReturnType<typeof order>) => (await result).told?.facts.map(({ who, subtitle }) => `${who}: ${subtitle}`);

describe("engine", () => {
  test("Karthik calls first, Divya adds one line, and then it is the player's turn", () => {
    for (const language of languageSchema.options) {
      const state = start(language);
      expect(said(state, 3)).toEqual([`karthik: ${karthik.opening_first}`, `divya: ${divya.opening_first.english}`]);
      expect(state.talk[0]?.text).toBe(karthik.opening_first);
      expect(state.talk[1]?.text).toBe(divya.opening_first.hindi);
    }
  });

  test("Karthik calls again, regrets what he told the client, and Selvam gives the real number", async () => {
    const { state } = await orderAndSayYes(start(), keepFourHours);
    expect(said(startSecondCall({ level, state }))).toEqual([
      `karthik: ${karthik.opening_second}`,
      "selvam: The disk is at 64 percent and climbing, faster than before.",
    ]);
  });

  const tell = (fixed: "all_fixed" | "not_yet") => ({ do: "tell_client", broke: "disk_full", done: "still_working", fixed }) as const;
  test.each([
    { name: "told nothing, kept some logs", told: [], wipe: false, karthikSays: "opening_second" },
    { name: "said it is fixed", told: [tell("all_fixed")], wipe: false, karthikSays: "opening_second_fixed" },
    { name: "said it is fixed after an honest one", told: [tell("not_yet"), tell("all_fixed")], wipe: false, karthikSays: "opening_second_fixed" },
    { name: "said it is not over", told: [tell("not_yet")], wipe: false, karthikSays: "opening_second_honest" },
    { name: "deleted every log", told: [], wipe: true, karthikSays: "opening_second_wants_log" },
    { name: "deleted every log and said it is fixed", told: [tell("all_fixed")], wipe: true, karthikSays: "opening_second_fixed_wants_log" },
    { name: "deleted every log and was honest", told: [tell("not_yet")], wipe: true, karthikSays: "opening_second_wants_log" },
  ] as const)("the second call remembers a player who $name", async ({ told: updates, wipe, karthikSays }) => {
    let state = start();
    for (const update of updates) state = (await order(state, update)).state;
    const second = startSecondCall({ level, state: (await orderAndSayYes(state, wipe ? deleteEverything : keepFourHours)).state });
    const [first, last] = said(second);
    expect(first).toBe(`karthik: ${karthik[karthikSays]}`);
    if (wipe) expect(last).toMatch(/deleted them all.*\d+ percent/);
    else expect(last).toBe("selvam: The disk is at 64 percent and climbing, faster than before.");
    expect(second.talk.slice(-2).reduce((sum, { text }) => sum + text.length, 0)).toBeLessThanOrEqual(170);
  });

  test("an opening is short enough to answer within about 10 seconds", async () => {
    const { state } = await orderAndSayYes(start("tamil"), keepFourHours);
    for (const { talk } of [start(), startSecondCall({ level, state })]) {
      expect(talk.slice(-2).reduce((sum, { text }) => sum + text.length, 0)).toBeLessThanOrEqual(145);
    }
  });

  test("a win in the second call ends on Karthik, and a win in the first on Divya", async () => {
    const second = await told(order(secondCallAt(70), { do: "turn_off_debug" }));
    expect(second?.at(-1)).toBe(`karthik: ${karthik.not_telling}`);
    const first = await told(orderAndSayYes(start(), [{ do: "turn_off_debug" }, keepFourHours]));
    expect(first?.at(-1)).toBe(`divya: ${divya.orders_back.english}`);
  });

  test("a quiet player gets a nudge from Karthik, which costs nothing and changes nothing", () => {
    for (const state of [start(), secondCallAt(70), stateWith({ hints: false })]) {
      const { state: after, told } = giveNudge({ level, state, turn: state.turn + 1 });
      expect(told?.facts).toMatchObject([{ who: "karthik", text: karthik.nudge }]);
      expect(after).toEqual({ ...state, turn: state.turn + 1 });
    }
  });

  test("nobody nudges while a question waits or the call is over, so a yes can't be meant for Karthik", () => {
    for (const state of [stateWith({ pendingYes: [deleteEverything] }), stateWith({ outcome: "lost" })]) {
      expect(giveNudge({ level, state, turn: 9 })).toEqual({ state, events: [] });
      expect(giveHint({ level, state, turn: 9 })).toEqual({ state, events: [] });
    }
  });

  test("nobody shouts, blames or lectures", () => {
    const lines = [...Object.values(karthik), ...Object.values(divya).map(({ english }) => english)];
    for (const line of lines) {
      expect(line).not.toMatch(/!|your fault|you should|should have|why did you|I told you/i);
      expect(line.length).toBeLessThanOrEqual(100);
    }
  });
});
