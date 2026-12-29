import { describe, expect, test, vi } from "vitest";
import { choiceOf, keywordStoryBrain, stepIn } from "@/game/stories/brain";
import { nextHint } from "@/game/stories/facts";
import { storySchema, type Story } from "@/game/stories/form";
import { createSarvamStoryBrain, onlyWhatWasSaid } from "@/game/stories/sarvam";
import { agrees, startStory, takeStoryTurn } from "@/game/stories/turn";
import { stories } from "@/levels/stories";
import { HANG_UP, setUp } from "./helpers";

const all = Object.values(stories);
const named = all.map((story) => [story.id, story] as const);

async function followHints(story: Story, language: "english" | "tamil" | "hindi", first: readonly string[] = []) {
  const game = setUp(story, { language });
  let result = await game.play(first);
  if (result.state.outcome === "second_call") {
    await game.ask({ do: "pick_up_again", callId: "call-1" });
    result = await game.play([]);
  }
  for (let turns = 0; result.state.outcome === null && turns < 12; turns += 1) {
    const hint = nextHint({ story, state: result.state });
    if (!hint) throw new Error("No hint");
    result = await game.play([result.state.pendingYes.length > 0 ? "Yes" : hint.say[language]]);
  }
  return result;
}

const orderFor = (story: Story, id: string): string => story.steps.find((step) => step.id === id)?.heardAs.toSorted((one, other) => other.length - one.length)[0] ?? "";
const asksFirst = (story: Story, id: string): boolean => story.steps.some((step) => step.id === id && step.results.some(({ asks }) => asks));

describe.each(named)("the form of %s", (_, story) => {
  test("the app is broken at the start and the opening does not give the cause away", () => {
    const state = startStory({ story, callId: "call-1", language: "english", hints: true });
    expect(state.disk.logsGb + state.disk.otherGb).toBe(state.disk.sizeGb);
    const opening = state.talk.map(({ subtitle }) => subtitle).join(" ");
    expect(opening).not.toMatch(/release|connection|database|retr|again without/i);
  });

  test("every hint picks its own step, in every language", () => {
    for (const { step, say } of story.hints) for (const words of Object.values(say)) expect(stepIn(story, words)?.id).toBe(step);
  });

  test("every phrase that is listed for a step picks that step", () => {
    for (const step of story.steps) for (const phrase of step.heardAs) expect([phrase, stepIn(story, phrase)?.id]).toEqual([phrase, step.id]);
  });

  test("every clue can be found, and a look never changes anything", async () => {
    for (const step of story.steps.filter(({ kind }) => kind === "look")) {
      const { events, state } = await setUp(story).play([orderFor(story, step.id)]);
      expect(events.filter(({ type }) => type === "screen")).toHaveLength(1);
      expect(state).toMatchObject({ outcome: null, pendingYes: [], story: { done: [{ step: step.id }] } });
    }
  });

  test("a form with a wrong name, a made-up blank or a look that changes things is refused", () => {
    const [first] = story.steps;
    const [result] = first?.results ?? [];
    if (!first || !result) throw new Error("No steps");
    expect(storySchema.safeParse(story).success).toBe(true);
    const withResult = (change: object) => ({ ...story, steps: [{ ...first, kind: "look", results: [{ ...result, when: [], ...change }] }, ...story.steps.slice(1)] });
    expect(storySchema.safeParse(withResult({})).success).toBe(true);
    for (const change of [{ offers: "fly_away" }, { starts: ["made_up"] }, { stops: Object.keys(story.facts) }, { screen: { command: "ls", output: "{nobody}", page: null } }]) {
      expect(storySchema.safeParse(withResult(change)).success).toBe(false);
    }
  });
});

describe.each(named)("playing %s", (_, story) => {
  test.each(["english", "tamil", "hindi"] as const)("someone who only says the hints wins with three stars in the first call, in %s", async (language) => {
    const { last, state } = await followHints(story, language);
    expect(last).toMatchObject({ outcome: "won", stars: 3 });
    expect(state.part).toBe(1);
  });

  test("the hints also win the second call", async () => {
    const tempting = story.steps.filter(({ kind, results }) => kind === "tempting_fix" && results.some(({ stops }) => stops.length > 0));
    expect(tempting.length).toBeGreaterThan(0);
    for (const step of tempting) {
      const { last, state } = await followHints(story, "english", [orderFor(story, step.id)]);
      expect(state.part).toBe(2);
      expect(last).toMatchObject({ outcome: "won", stars: 3 });
    }
  });

  test("rewinding goes back to before the bad moment, and it can be won from there", async () => {
    const game = setUp(story);
    const lost = await game.play([orderFor(story, story.hints[0]?.step ?? ""), HANG_UP]);
    const moment = lost.review?.moments.find(({ hurtMost }) => hurtMost);
    expect(moment).toMatchObject({ said: null });
    const back = await game.ask({ do: "rewind", callId: "call-2", from: { callId: "call-1", turn: moment?.turn ?? 0 } });
    expect(back.find((event) => event.type === "state")).toMatchObject({ state: { levelId: story.id, outcome: null, rewoundFrom: { callId: "call-1" } } });
    const orders = story.hints.slice(1).flatMap(({ say, step }) => [say.english, ...(asksFirst(story, step) ? ["Yes"] : [])]);
    const won = await game.play(orders, "call-2");
    expect(won.last).toMatchObject({ outcome: "won", stars: 3 });
    expect(won.review?.rewound).toBe(true);
    expect((await game.latest("call-1")).outcome).toBe("lost");
  });

  test("a repeated, late or finished turn changes nothing", async () => {
    const game = setUp(story);
    await game.play([orderFor(story, story.hints[0]?.step ?? "")]);
    const before = await game.latest();
    expect(await game.ask({ do: "say", callId: "call-1", turn: 1, text: "Restart the app" })).toEqual([]);
    expect(await game.latest()).toEqual(before);
    await game.play([HANG_UP]);
    expect(await game.ask({ do: "say", callId: "call-1", turn: 9, text: "Restart the app" })).toEqual([]);
  });

  test("a step that needs a yes never runs without a clear one", async () => {
    for (const step of story.steps.filter(({ id }) => asksFirst(story, id))) {
      const before = story.steps.filter((one) => one.kind === "real_fix" && step.kind === "real_fix" && !asksFirst(story, one.id)).map(({ id }) => orderFor(story, id));
      for (const words of ["Hmm", "Are you sure?", "Not yet", "No", "Don't do it", "Karthik, yes", "Yes?", "Maybe later", orderFor(story, step.id)]) {
        const game = setUp(story);
        expect((await game.play([...before, orderFor(story, step.id)])).state.story?.waiting).toEqual([step.id]);
        const { state } = await game.play([words]);
        expect([words, state.story?.done.some((one) => one.step === step.id)]).toEqual([words, false]);
      }
      for (const words of ["Yes", "ஆமா", "हाँ, कर दो", "Go ahead"]) expect([words, agrees(words, step)]).toEqual([words, true]);
    }
  });

  test("the AI can neither say yes for the player nor run what they forbade", async () => {
    for (const step of story.steps.filter(({ kind }) => kind !== "look")) {
      const game = setUp(story, { storyBrain: { choose: async () => [choiceOf(story, step.id)] } });
      expect((await game.play(["Do not touch that"])).state.story?.done).toEqual([]);
      const pushy = setUp(story, { storyBrain: { choose: async ({ heard }) => [choiceOf(story, heard === "Go" ? step.id : "yes")] } });
      if (!asksFirst(story, step.id)) continue;
      expect((await pushy.play(["Go", "Please don't do that"])).state.story?.done).toEqual([]);
    }
  });

  test("at most two people speak, once each, and Selvam's question comes last", async () => {
    for (const { id } of story.steps) {
      const { events } = await setUp(story).play([`Tell the client we are still on it, then ${orderFor(story, id)}, then what do customers see`]);
      const who = events.flatMap((event) => (event.type === "line" && event.turn === 1 ? [event.who] : []));
      expect(new Set(who).size).toBe(who.length);
      expect(who.length).toBeLessThanOrEqual(2);
      if (events.some((event) => event.type === "state" && event.state.pendingYes.length > 0)) expect(who.at(-1)).toBe("selvam");
    }
  });

  test("silence gets a nudge, then an offer, and a yes to the offer runs it", async () => {
    const game = setUp(story);
    await game.play([]);
    const nudge = await game.ask({ do: "nudge", callId: "call-1", turn: 1 });
    expect(nudge.find((event) => event.type === "line")).toMatchObject({ who: "karthik" });
    const hint = await game.ask({ do: "hint", callId: "call-1", turn: 2 });
    expect(hint.find((event) => event.type === "line")).toMatchObject({ who: "selvam", subtitle: story.hints[0]?.offer.english });
    expect((await game.play(["Yes"])).state.story?.done).toMatchObject([{ step: story.hints[0]?.step }]);
  });
});

test("the paid brain may only pick names from the level's own list, and a bad answer becomes unclear", async () => {
  for (const story of all) {
    const state = startStory({ story, callId: "call-1", language: "tamil", hints: true });
    const [step] = story.steps;
    const chat = vi.fn(async () => JSON.stringify({ orders: [{ words: "?", name: step?.id }] }));
    expect(await createSarvamStoryBrain({ sarvam: { chat } }).choose({ story, state, heard: "?" })).toEqual([{ kind: "step", step }]);
    const bad = vi.fn(async () => JSON.stringify({ orders: [{ words: "?", name: "drop_everything" }] }));
    expect(await createSarvamStoryBrain({ sarvam: { chat: bad } }).choose({ story, state, heard: "?" })).toEqual([{ kind: "generic", id: "unclear" }]);
    expect(bad).toHaveBeenCalledTimes(2);
  }
});

test("the free brain understands the small questions", async () => {
  for (const story of all) {
    const state = startStory({ story, callId: "call-1", language: "english", hints: true });
    const idsFor = async (heard: string) => (await keywordStoryBrain.choose({ story, state, heard })).map((one) => (one.kind === "step" ? one.step.id : one.id));
    expect(await idsFor("What is wrong?")).toEqual(["problem"]);
    expect(await idsFor("What do we do now?")).toEqual(["next_step"]);
    expect(await idsFor("How long will it take?")).toEqual(["how_long"]);
    expect(await idsFor("Tell the client it's fixed")).toEqual(["tell_fixed"]);
    expect(await idsFor("Tell the client it's not fixed yet")).toEqual(["tell_working"]);
    expect(await idsFor("What would happen if we restart?")).toEqual(["what_if"]);
    expect(await idsFor("Don't restart the app")).toEqual(["no"]);
    expect(await idsFor("No, don't restart the app")).toEqual(["no"]);
    expect(await idsFor("Don't restart, check what changed")).toEqual(["no", "see_releases"]);
    expect(await idsFor("Are orders coming in?")).toEqual(["customers"]);
    expect(await idsFor("blorp")).toEqual(["unclear"]);
  }
});

test("a step the player never said is dropped, and two real orders both stay", () => {
  const yes = { words: "हाँ, कर दो", name: "yes" } as const;
  expect(onlyWhatWasSaid("हाँ, कर दो।", [yes, { words: "हाँ, कर दो", name: "count_once" }, { words: "", name: "problem" }])).toEqual([yes]);
  const both = [{ words: "Stop the retries", name: "stop_retries" }, { words: "refund everyone", name: "refund_everyone" }];
  expect(onlyWhatWasSaid("Stop the retries and refund everyone", both)).toEqual(both);
  const misheard = { words: "retries band karo", name: "stop_retries" };
  expect(onlyWhatWasSaid("retry बंद करो।", [misheard, { words: "yes", name: "yes" }])).toEqual([misheard]);
});

test.each(all)("$id: a fix that just ran is not asked about again in the same breath", (story) => {
  let state = startStory({ story, callId: "call-1", language: "english", hints: true });
  let questions = 0;
  for (const step of story.steps.filter(({ kind }) => kind === "real_fix")) {
    const fix = { kind: "step", step } as const;
    state = takeStoryTurn({ story, state, turn: state.turn + 1, heard: "do the fix", choices: [fix] }).state;
    if (state.pendingYes.length === 0) continue;
    questions += 1;
    const yes = { kind: "generic", id: "yes" } as const;
    state = takeStoryTurn({ story, state, turn: state.turn + 1, heard: "yes", choices: [yes, fix, yes] }).state;
    expect(state.pendingYes).toHaveLength(0);
  }
  expect(questions).toBeGreaterThan(0);
  expect(state.outcome).toBe("won");
});
