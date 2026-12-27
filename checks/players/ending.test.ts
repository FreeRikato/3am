import { describe, expect, test } from "vitest";
import type { Brain } from "@/game/brain";
import { keywordBrain } from "@/game/brain/fake";
import { createCallDesk, type CallOrder } from "@/game/call";
import { countStars } from "@/game/rules";
import { pretendServer } from "@/game/server";
import { didWellSchema, gameEventSchema, missedSchema, type Action, type GameEvent, type GameState } from "@/game/shapes";
import { createMemoryStore } from "@/game/store";
import { pretendVoice } from "@/game/voice/fake";
import { level1 } from "@/levels/level-1";
import { deleteEverything, diskPercent, fillForm, keepFourHours } from "../helpers";

const { didWell, missed } = level1.report;
const HANG_UP = "hang up";
type Review = Extract<GameEvent, { type: "review" }>;

function setUp(brain: Brain = keywordBrain) {
  const store = createMemoryStore();
  const desk = createCallDesk({ level: level1, brain, voice: pretendVoice, server: pretendServer, store });
  const latest = async (callId: string): Promise<GameState> => {
    const state = await store.load({ callId });
    if (!state) throw new Error("No save");
    return state;
  };
  async function play(callId: string, orders: readonly string[]) {
    const events: GameEvent[] = [];
    const ask = async (order: CallOrder) => events.push(...(await Array.fromAsync(desk.answer(order))));
    if (!(await store.load({ callId }))) await ask({ do: "start", callId, language: "english", hints: true });
    for (const text of orders) {
      if ((await latest(callId)).outcome === "second_call") await ask({ do: "pick_up_again", callId });
      const state = await latest(callId);
      if (state.outcome !== null) break;
      const turn = state.turn + 1;
      await ask(text === HANG_UP ? { do: "hang_up", callId, turn } : { do: "say", callId, turn, text });
    }
    for (const event of events) expect(gameEventSchema.parse(event)).toEqual(event);
    const reviews = events.filter((event): event is Review => event.type === "review");
    return { events, reviews, review: reviews.at(-1), state: await latest(callId) };
  }
  const rewind = async (callId: string, from: { callId: string; turn: number }) =>
    Array.fromAsync(desk.answer({ do: "rewind", callId, from }));
  return { store, play, rewind };
}

const playOnce = async (...orders: readonly string[]) => {
  const { review, state } = await setUp().play("call-1", orders);
  if (!review) throw new Error("No review");
  return { ...review, stars: countStars({ level: level1, state }) };
};
const skillsOf = ({ skills }: Pick<Review, "skills">) => Object.fromEntries(skills.map(({ habit, shown }) => [habit, shown]));
const clearSpace = ["Delete the old logs", "Yes"];
const wait = Array.from({ length: 14 }, () => "Any errors?");

describe("engine", () => {
  test("a careful win gets three stars, every habit and nothing missed", async () => {
    const { report, stars, ...review } = await playOnce("Any errors?", "What's writing so much?", "Turn it off, then clear the logs", "Yes");
    expect(stars).toBe(3);
    expect(report).toEqual({
      fixedInMinutes: 8,
      whatBroke: level1.cause,
      didWell: didWell.found_first,
      missed: missed.nothing.text,
      nextTime: missed.nothing.nextTime,
    });
    expect(skillsOf(review)).toMatchObject({ look_first: "yes", what_changed: "yes", fix_safely: "yes" });
    expect(review.rewound).toBe(false);
    expect(review.moments.some((moment) => moment.hurtMost)).toBe(false);
  });

  test("a reckless win says what was lost, and never gets three stars", async () => {
    const { report, stars, ...review } = await playOnce("Delete everything", "Yes", "Turn off debug logging");
    expect(stars).toBe(2);
    expect(report.missed).toBe(missed.evidence_lost.text);
    expect(skillsOf(review)).toMatchObject({ look_first: "no", what_changed: "no", fix_safely: "no" });
  });

  test("clearing the space without the cause is what the report names, and the minutes count both calls", async () => {
    const { report } = await playOnce("Any errors?", ...clearSpace, "What's writing so much?", "Turn it off");
    expect(report).toMatchObject({ fixedInMinutes: 57, didWell: didWell.error_first, missed: missed.cleared_blind.text });
  });

  test("a call that was never fixed says so", async () => {
    expect((await playOnce(...clearSpace, HANG_UP)).report.fixedInMinutes).toBeNull();
    const nothing = await playOnce(HANG_UP);
    expect(nothing.report).toMatchObject({ fixedInMinutes: null, didWell: didWell.picked_up, missed: missed.hung_up_while_down.text });
    expect(skillsOf(nothing)).toMatchObject({ look_first: "not_yet", what_changed: "not_yet", fix_safely: "not_yet" });
  });

  test("hanging up while he still waits for a yes, with the cause known and left on, says so", async () => {
    const { report } = await playOnce("What's writing so much?", "Delete the old logs, then delete everything", "Yes", HANG_UP);
    expect(report).toMatchObject({ fixedInMinutes: null, didWell: didWell.found_first, missed: missed.hung_up_early.text });
  });

  test("there is no review between the two calls", async () => {
    const { reviews, state } = await setUp().play("call-1", clearSpace);
    expect(state.outcome).toBe("second_call");
    expect(reviews).toEqual([]);
  });

  test("the timeline has each turn of both calls, with the time and the words", async () => {
    const { moments } = await playOnce("Any errors?", ...clearSpace, "How full is the disk?", HANG_UP);
    expect(moments.map(({ turn, part, elapsedSeconds, said }) => [turn, part, elapsedSeconds / 60, said])).toEqual([
      [1, 1, 0, "Any errors?"],
      [2, 1, 2, "Delete the old logs"],
      [3, 1, 4, "Yes"],
      [5, 2, 53, "How full is the disk?"],
      [6, 2, 55, null],
    ]);
  });

  test("a turn where only Selvam spoke is not one of your moments", async () => {
    const store = createMemoryStore();
    const desk = createCallDesk({ level: level1, brain: keywordBrain, voice: pretendVoice, server: pretendServer, store });
    const ask = async (order: CallOrder) => Array.fromAsync(desk.answer(order));
    await ask({ do: "start", callId: "call-1", language: "english", hints: true });
    await ask({ do: "hint", callId: "call-1", turn: 1 });
    const ended = await ask({ do: "hang_up", callId: "call-1", turn: 2 });
    expect(ended.find((event) => event.type === "review")).toMatchObject({ moments: [{ turn: 2, said: null }] });
  });

  test.each([
    { name: "hanging up while nobody can order", orders: ["Any errors?", HANG_UP], turn: 2, said: null },
    { name: "letting the disk fill up again", orders: ["Any errors?", ...clearSpace, ...wait], turn: 3, said: "Yes" },
  ])("after $name, the right turn is named, and going back there can win", async ({ orders, turn, said }) => {
    const { play, rewind, store } = setUp();
    const { review, state } = await play("call-1", orders);
    expect(state.outcome).toBe("lost");
    expect(review?.moments.filter((moment) => moment.hurtMost)).toMatchObject([{ turn, said }]);
    const before = JSON.stringify(await store.history({ callId: "call-1" }));

    const events = await rewind("call-2", { callId: "call-1", turn });
    expect(events.map((event) => event.type)).toEqual(["state", "line", "voice"]);
    expect(events[0]).toMatchObject({ callId: "call-2", state: { turn: turn - 1, outcome: null } });
    const again = await play("call-2", ["No, wait", "Turn off debug logging", ...clearSpace]);
    expect(again.state).toMatchObject({ outcome: "won", rewoundFrom: { callId: "call-1", turn } });
    expect(again.review?.rewound).toBe(true);
    expect(again.review?.moments[0]?.turn).toBe(1);
    expect(JSON.stringify(await store.history({ callId: "call-1" }))).toBe(before);
  });

  test("a rewound call stays marked when it is rewound again", async () => {
    const { play, rewind } = setUp();
    await play("call-1", ["Any errors?", HANG_UP]);
    await rewind("call-2", { callId: "call-1", turn: 2 });
    await play("call-2", [HANG_UP]);
    await rewind("call-3", { callId: "call-2", turn: 1 });
    const { review, state } = await play("call-3", [HANG_UP]);
    expect(state.rewoundFrom).toEqual({ callId: "call-2", turn: 1 });
    expect(review?.rewound).toBe(true);
  });

  test("going back brings back Selvam's own words, with the English under them", async () => {
    const { play, rewind } = setUp();
    await play("call-1", ["Delete everything", HANG_UP]);
    const events = await rewind("call-2", { callId: "call-1", turn: 2 });
    expect(events[0]).toMatchObject({ state: { pendingYes: [deleteEverything] } });
    expect(events[1]).toMatchObject({ subtitle: level1.lines.ask_delete_all.english });
  });

  test("a moment that does not exist is refused, and nothing is saved", async () => {
    const { play, rewind, store } = setUp();
    await play("call-1", [...clearSpace, HANG_UP]);
    for (const from of [{ callId: "call-1", turn: 3 }, { callId: "call-1", turn: 99 }, { callId: "gone", turn: 1 }]) {
      expect(await rewind("call-2", from)).toMatchObject([{ type: "error", problem: "no_save" }]);
    }
    expect(await store.load({ callId: "call-2" })).toBeNull();
  });
});

type Seen = {
  readonly saves: readonly GameState[];
  readonly state: GameState;
  readonly commands: readonly { readonly turn: number; readonly command: string; readonly output: string }[];
};

const CHANGE = /^sudo /;
const DELETE = /^sudo find .* -delete$/;
const LOOK = /^(tail|df|du|grep|open) /;
const firstTurn = ({ commands }: Seen, pattern: RegExp) => commands.find(({ command }) => pattern.test(command))?.turn ?? Infinity;
const looksFirst = ({ commands }: Seen) => LOOK.test(commands.find(({ command }) => LOOK.test(command) || CHANGE.test(command))?.command ?? "");
const sawCause = ({ commands }: Seen) =>
  commands.find(({ command, output }) => output.includes("LOG_LEVEL=debug") || command === "open releases")?.turn ?? Infinity;
const isUp = (state: GameState) => diskPercent(state) < 100;
const cameBack = ({ saves }: Seen) => saves.find((save, at) => at > 0 && isUp(save) && !isUp(saves[at - 1] ?? save))?.turn ?? Infinity;
const wipedAll = ({ saves }: Seen) => saves.some((save) => save.disk.logsGb === 0);

const wentWell: Record<keyof typeof didWell, (seen: Seen) => boolean> = {
  found_first: (seen) => sawCause(seen) < firstTurn(seen, CHANGE),
  first_call_fix: ({ state }) => state.outcome === "won" && state.part === 1 && !state.settings.debugLogging,
  error_first: ({ commands }) => /^tail /.test(commands[0]?.command ?? ""),
  looked_first: looksFirst,
  kept_logs: (seen) => firstTurn(seen, DELETE) < Infinity && seen.state.disk.logsGb > 0,
  orders_back: (seen) => cameBack(seen) < Infinity,
  picked_up: () => true,
};
const wentWrong: Record<keyof typeof missed, (seen: Seen) => boolean> = {
  hung_up_while_down: ({ state, saves }) => !isUp(state) && state.outcome === "lost" && state.talk.length === saves.at(-2)?.talk.length,
  evidence_lost: wipedAll,
  cleared_blind: (seen) => cameBack(seen) < sawCause(seen) && seen.saves.find((save) => save.turn === cameBack(seen))?.settings.debugLogging === true,
  left_it_on: (seen) => seen.saves.some((save) => save.part === 2) && sawCause(seen) <= cameBack(seen),
  hung_up_early: ({ state }) => state.outcome === "hung_up" && state.settings.debugLogging,
  changed_first: (seen) => firstTurn(seen, CHANGE) < Infinity && !looksFirst(seen),
  never_asked: (seen) => sawCause(seen) === Infinity,
  nothing: (seen) => countStars({ level: level1, state: seen.state }) === 3 && sawCause(seen) < Infinity && looksFirst(seen),
};

function randomFrom(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 1_103_515_245 + 12_345) % 2_147_483_648;
    return value / 2_147_483_648;
  };
}

const choices: readonly Action[] = [
  { do: "yes" }, { do: "yes" }, { do: "yes" }, { do: "no" }, keepFourHours, deleteEverything, { do: "turn_off_debug" }, { do: "undo_release" },
  { do: "check_errors" }, { do: "check_disk" }, { do: "find_big" }, { do: "find_log_writer" }, { do: "restart" }, { do: "add_disk" },
  { do: "open_page", page: "releases" }, { do: "open_page", page: "graphs" }, { do: "explain", topic: "logs" }, { do: "unclear" },
];

describe("engine", () => {
  const said = new Set<string>();

  test.each([1, 51, 101, 151, 201, 251, 301, 351])("over 50 random calls from seed %i, the report claims nothing that the screens and saves do not show", async (first) => {
    for (let seed = first; seed < first + 50; seed += 1) {
      const random = randomFrom(seed * 7919);
      const forms = new Map<string, ReturnType<typeof fillForm>>();
      const orders = Array.from({ length: 20 }, () => {
        if (random() < 0.08) return HANG_UP;
        const steps = Array.from({ length: 1 + Math.floor(random() * 2) }, () => choices[Math.floor(random() * choices.length)] ?? { do: "unclear" as const });
        const words = steps.map((step) => (step.do === "delete_logs" ? `delete_logs, keep ${step.keep_last_hours} hours` : step.do === "open_page" ? `open ${step.page}` : step.do)).join(", ");
        forms.set(words, fillForm(...steps));
        return words;
      });
      const brain: Brain = { ...keywordBrain, understand: async ({ heard }) => forms.get(heard) ?? fillForm({ do: "unclear" }) };
      const { play, store } = setUp(brain);
      const { events, review, state } = await play("call-1", [...orders, HANG_UP]);
      if (!review) throw new Error(`No review for seed ${seed}`);
      const saves = await store.history({ callId: "call-1" });
      const commands = events.flatMap((event) => (event.type === "screen" ? [{ turn: event.turn, command: event.command, output: event.output }] : []));
      const seen = { saves, state, commands };
      const { report } = review;
      const well = didWellSchema.options.find((id) => didWell[id] === report.didWell) ?? "picked_up";
      const wrong = missedSchema.options.find((id) => missed[id].text === report.missed) ?? "nothing";
      const story = `seed ${seed}: ${JSON.stringify(report)} ${JSON.stringify(commands)}`;
      expect(wentWell[well](seen), story).toBe(true);
      expect(wentWrong[wrong](seen), story).toBe(true);
      const fixed = saves.find((save) => isUp(save) && !save.settings.debugLogging);
      expect(report.fixedInMinutes, story).toBe(fixed ? fixed.clock.elapsedSeconds / 60 : null);
      const skills = skillsOf(review);
      expect(skills.look_first === "yes", story).toBe(looksFirst(seen));
      expect(skills.fix_safely === "no", story).toBe(wipedAll(seen));
      if (wipedAll(seen)) expect(countStars({ level: level1, state }), story).toBeLessThan(3);
      expect(skills.what_changed === "yes", story).toBe(sawCause(seen) < Infinity);
      const worst = review.moments.filter((moment) => moment.hurtMost);
      expect(worst.map((moment) => moment.turn), story).toEqual(state.outcome !== "lost" ? [] : [isUp(saves.at(-2) ?? state) || state.part === 2 ? cameBack(seen) : state.turn]);
      said.add(report.didWell).add(report.missed);
    }
  });

  test("those random calls reach every line of the report but the rare one checked above", () => {
    const { hung_up_early: rare, ...common } = missed;
    said.delete(rare.text);
    expect([...said].sort()).toEqual([...Object.values(didWell), ...Object.values(common).map(({ text }) => text)].sort());
  });
});
