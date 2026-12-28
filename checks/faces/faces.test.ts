import { describe, expect, test } from "vitest";
import { createActor } from "@/components/faces/actor";
import { moodOf, reactionTo, type Moment } from "@/components/faces/feelings";
import { LOOKS, type Mood } from "@/components/faces/moods";
import { randomFrom } from "@/components/call/random";
import { restingHands } from "@/components/call/hands";
import { stateWith } from "../helpers";

const quiet: Moment = { status: "yourTurn", state: stateWith(), screens: [], hands: restingHands, problem: null };
const flowing = stateWith();
flowing.disk.logsGb = 90;
const df = { command: "df -h /", output: "/dev/nvme0n1p1  200G  200G  0G  100% /" };

describe("engine", () => {
  test("a full disk on his screen shocks everyone, once", () => {
    const seen = { ...quiet, screens: [df] };
    expect(reactionTo(quiet, seen)?.moods).toEqual({ selvam: "shock", karthik: "shock", divya: "shock" });
    expect(reactionTo(seen, { ...seen, status: "speaking" })).toBeNull();
    expect(reactionTo(quiet, { ...quiet, screens: [{ ...df, isRunning: true }] })).toBeNull();
  });

  test("they cheer when orders come back, and are shocked when they stop again", () => {
    const working = { ...quiet, state: flowing };
    expect(reactionTo(quiet, working)?.moods.divya).toBe("cheer");
    expect(reactionTo(working, quiet)?.moods.divya).toBe("shock");
    expect(reactionTo({ ...quiet, state: null }, working)).toBeNull();
  });

  test("asking to delete every log makes them panic, keeping some does not", () => {
    const asked = (hours: number) => ({ ...quiet, state: { ...stateWith(), pendingYes: [{ do: "delete_logs" as const, keep_last_hours: hours }] } });
    expect(reactionTo(quiet, asked(0))?.moods.karthik).toBe("panic");
    expect(reactionTo(quiet, asked(4))).toBeNull();
  });

  test("whoever speaks talks, the others listen, and Selvam looks down while he types", () => {
    expect(moodOf("divya", { ...quiet, status: "speaking" }, "divya")).toBe("talk");
    expect(moodOf("selvam", { ...quiet, status: "speaking" }, "divya")).toBe("listen");
    expect(moodOf("selvam", { ...quiet, status: "thinking", hands: { ...restingHands, typing: { into: "terminal", text: "df" } } }, null)).toBe("type");
    expect(moodOf("karthik", quiet, null)).toBe("worried");
    expect(moodOf("karthik", { ...quiet, state: flowing }, null)).toBe("happy");
  });

  test("the mouth follows the voice, and shuts in a pause", () => {
    const mouthsAt = (loudness: number) => {
      const act = createActor("selvam", randomFrom(3));
      return new Set(Array.from({ length: 200 }, (_, frame) => act(frame * 33, { mood: "talk", isSpeaking: true, loudness }).mouth));
    };
    expect(mouthsAt(0.6).size).toBeGreaterThanOrEqual(3);
    expect([...mouthsAt(0.6)]).not.toContain("rest");
    expect([...mouthsAt(0)].every((mouth) => mouth === "rest" || mouth === "hmm")).toBe(true);
  });

  test("everyone blinks, and nothing moves with reduced motion", () => {
    const eyes = (isStill: boolean) => {
      const act = createActor("divya", randomFrom(5));
      return Array.from({ length: 400 }, (_, frame) => act(frame * 33, { mood: "calm", isSpeaking: false, loudness: 0 }, isStill));
    };
    expect(Math.min(...eyes(false).slice(20).map(({ eye }) => eye))).toBeLessThan(0.2);
    const still = eyes(true).slice(1).map((pose) => JSON.stringify({ ...pose, beat: 0, gaze: 0 }));
    expect(new Set(still).size).toBe(1);
  });

  test("each mood can be told apart", () => {
    const seen = new Set((Object.keys(LOOKS) as Mood[]).map((mood) => JSON.stringify([LOOKS[mood].mouth, LOOKS[mood].eye, LOOKS[mood].slope])));
    expect(seen.size).toBe(Object.keys(LOOKS).length);
  });
});
