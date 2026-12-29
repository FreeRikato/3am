import { describe, expect, test } from "vitest";
import { level3 } from "@/levels/level-3";
import { HANG_UP, setUp } from "./helpers";

const { didWell, missed } = level3.report;
const fix = ["Stop the retries", "Make each payment count only once", "Yes"];
const wait = Array.from({ length: 24 }, () => "Show me the payments");

describe("level 3, customers are charged twice", () => {
  test("finding the rule, stopping the retries and counting each payment once is a clean win with three stars", async () => {
    const { last, review, state, ended } = await setUp(level3).play(["Show me the payments", "When does the app try again?", ...fix]);
    expect(ended).toHaveLength(1);
    expect(last).toMatchObject({ outcome: "won", stars: 3 });
    expect(state).toMatchObject({ part: 1, story: { facts: [] } });
    expect(review?.report).toEqual({ fixedInMinutes: 10, whatBroke: level3.cause, didWell: didWell.found_first, missed: missed.nothing.text, nextTime: missed.nothing.nextTime });
  });

  test("a few refunds calm people down, then the phone rings again with more people charged", async () => {
    const { ended, said, state } = await setUp(level3).play(["Refund the people who complained", "Refund them"]);
    expect(ended).toMatchObject([{ outcome: "second_call", stars: 1 }]);
    expect(state).toMatchObject({ part: 2, outcome: null });
    expect(said).toContain("140 people have been charged twice now. We never stopped the reason.");
    expect(said).toContain("Refunded 19 more. But the app can still charge the next person twice.");
  });

  test("the second call can still be won, and the report says the refund came first", async () => {
    const { last, review } = await setUp(level3).play(["Refund the people who complained", ...fix]);
    expect(last).toMatchObject({ outcome: "won", stars: 3 });
    expect(review?.report.missed).toBe(missed.fixed_blind.text);
  });

  test("stopping the retries is only half of the fix, and nobody new is charged by the app after it", async () => {
    const game = setUp(level3);
    const first = await game.play(["Don't try again by yourself"]);
    expect(first.state).toMatchObject({ outcome: null, story: { facts: ["people_upset", "counts_twice"], meter: 44 } });
    expect((await game.play(["Show me the payments"])).state.story?.meter).toBe(44);
    expect((await game.play([HANG_UP])).last).toMatchObject({ outcome: "lost", stars: 0 });
  });

  test("counting once waits for the retries to stop, and a yes stops them", async () => {
    const game = setUp(level3);
    const { state, said } = await game.play(["Make each payment count only once"]);
    expect(said.at(-1)).toContain("Should I stop the retries first?");
    expect(state).toMatchObject({ pendingYes: [], story: { done: [], offered: "stop_retries" } });
    expect((await game.play(["Yes"])).state.story?.facts).not.toContain("retrying");
  });

  test("both halves in one order run in order, and the second still asks", async () => {
    const game = setUp(level3);
    const { state } = await game.play(["Stop the retries, then make each payment count only once"]);
    expect(state.story).toMatchObject({ done: [{ step: "stop_retries" }], waiting: ["count_once"] });
    expect((await game.play(["Yes"])).last).toMatchObject({ outcome: "won", stars: 3 });
  });

  test("refunding everyone costs a star", async () => {
    const { last, review } = await setUp(level3).play(["Refund everyone", "Yes", ...fix]);
    expect(last).toMatchObject({ outcome: "won", stars: 2 });
    expect(review?.report.missed).toBe(missed.costly.text);
  });

  test("hanging up at once loses, and so does waiting too long in the second call", async () => {
    const quick = await setUp(level3).play([HANG_UP]);
    expect(quick.last).toMatchObject({ outcome: "lost", stars: 0, points: 0 });
    expect(quick.review?.report).toMatchObject({ fixedInMinutes: null, missed: missed.hung_up_while_broken.text });
    const slow = await setUp(level3).play(["Refund the people who complained", ...wait]);
    expect(slow.last).toMatchObject({ outcome: "lost", stars: 0 });
    expect(slow.said.at(-1)).toBe("The bank has blocked all our payments. Nobody can pay now.");
    expect(slow.review?.moments.filter(({ hurtMost }) => hurtMost)).toMatchObject([{ said: "Refund the people who complained" }]);
  });
});
