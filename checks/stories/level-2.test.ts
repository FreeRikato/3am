import { describe, expect, test } from "vitest";
import { level2 } from "@/levels/level-2";
import { HANG_UP, setUp } from "./helpers";

const { didWell, missed } = level2.report;
const wait = Array.from({ length: 14 }, () => "Any errors?");

describe("level 2, the app loads forever", () => {
  test("finding the release and undoing it is a clean win with three stars", async () => {
    const { last, review, state, ended } = await setUp(level2).play(["What is the app waiting for?", "What changed tonight?", "Undo the release", "Yes"]);
    expect(ended).toHaveLength(1);
    expect(last).toMatchObject({ outcome: "won", stars: 3 });
    expect(state).toMatchObject({ part: 1, story: { facts: [], meter: 4 } });
    expect(review?.report).toEqual({ fixedInMinutes: 8, whatBroke: level2.cause, didWell: didWell.found_first, missed: missed.nothing.text, nextTime: missed.nothing.nextTime });
  });

  test("a restart opens the app, then the phone rings again with the connections climbing", async () => {
    const { ended, said, state } = await setUp(level2).play(["Restart the app", "How many connections are in use?"]);
    expect(ended).toMatchObject([{ outcome: "second_call", stars: 1 }]);
    expect(state).toMatchObject({ part: 2, outcome: null });
    expect(said).toContain("58 of the 100 connections are taken again, and it's climbing.");
    expect(said).toContain("62 of 100 are taken, and the line only goes up. Nobody gives one back.");
  });

  test("the second call can still be won, and the report says the restart came first", async () => {
    const { last, review } = await setUp(level2).play(["Restart the app", "What changed tonight?", "Undo the release", "Yes"]);
    expect(last).toMatchObject({ outcome: "won", stars: 3 });
    expect(review?.report.missed).toBe(missed.fixed_blind.text);
  });

  test("restarting the database costs a star, and only after a yes", async () => {
    const game = setUp(level2);
    const asked = await game.play(["Restart the database"]);
    expect(asked.state).toMatchObject({ outcome: null, pendingYes: [{ do: "yes" }], story: { waiting: ["restart_database"], done: [] } });
    const { last, review } = await game.play(["Yes", "Undo the release", "Yes"]);
    expect(last).toMatchObject({ outcome: "won", stars: 2 });
    expect(review?.report.missed).toBe(missed.costly.text);
  });

  test("hanging up while the app is stuck loses", async () => {
    const { last, review } = await setUp(level2).play(["What is the app waiting for?", HANG_UP]);
    expect(last).toMatchObject({ outcome: "lost", stars: 0, points: 0 });
    expect(review?.report).toMatchObject({ fixedInMinutes: null, missed: missed.hung_up_while_broken.text });
  });

  test("waiting too long in the second call loses, and names the moment that hurt", async () => {
    const { last, review, state } = await setUp(level2).play(["Restart the app", ...wait]);
    expect(last).toMatchObject({ outcome: "lost", stars: 0 });
    expect(state.part).toBe(2);
    expect(review?.moments.filter(({ hurtMost }) => hurtMost)).toMatchObject([{ said: "Restart the app" }]);
  });
});
