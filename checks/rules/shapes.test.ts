import { describe, expect, test } from "vitest";
import { z } from "zod";
import { actionNames, brainFormSchema, gameEventSchema, gameStateSchema, levelFactsSchema } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { keepFourHours, stateWith } from "../helpers";

describe("scaffold", () => {
  test("a state survives JSON", () => {
    const state = stateWith({
      turn: 3,
      pendingYes: [keepFourHours, { do: "turn_off_debug" }],
      talk: [{ who: "player", text: "பழைய logs delete பண்ணு" }],
      scoreEvents: [{ kind: "orders_saved", turn: 2, count: 5 }],
    });
    expect(gameStateSchema.parse(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  test("a state or event with an extra field, such as a key, is refused", () => {
    const event = { version: 2, callId: "call-1", turn: 1, type: "heard", text: "Hello" };
    expect(gameEventSchema.safeParse(event).success).toBe(true);
    expect(gameEventSchema.safeParse({ ...event, key: "x" }).success).toBe(false);
    expect(gameStateSchema.safeParse({ ...stateWith(), key: "x" }).success).toBe(false);
  });

  test("another version is refused", () => {
    expect(gameStateSchema.safeParse({ ...stateWith(), version: 1 }).success).toBe(false);
    expect(levelFactsSchema.safeParse({ ...level1, version: 1 }).success).toBe(false);
  });

  test("an event needs its call and turn", () => {
    expect(gameEventSchema.safeParse({ version: 2, turn: 1, type: "heard", text: "Hello" }).success).toBe(false);
    expect(gameEventSchema.safeParse({ version: 2, callId: "call-1", type: "heard", text: "Hello" }).success).toBe(false);
  });

  test("the form takes only listed actions with their own blanks", () => {
    const accepts = (...steps: unknown[]) => brainFormSchema.safeParse({ steps, say: "Okay." }).success;
    expect(accepts(keepFourHours)).toBe(true);
    expect(accepts({ do: "delete_logs" })).toBe(false);
    expect(accepts({ do: "delete_logs", keep_last_hours: -1 })).toBe(false);
    expect(accepts({ do: "restart", keep_last_hours: 4 })).toBe(false);
    expect(accepts({ do: "rm -rf /" })).toBe(false);
    expect(accepts({ do: "open_page", page: "shop" }, { do: "team_message", text: "On it" })).toBe(true);
    expect(accepts({ do: "open_page", page: "bank" })).toBe(false);
    expect(accepts({ do: "explain", topic: "df" }, { do: "look_up", command: "df -h" })).toBe(true);
    expect(accepts({ do: "look_up" })).toBe(false);
  });

  test("the form takes 1 to 3 steps", () => {
    const steps = (count: number) => Array.from({ length: count }, () => keepFourHours);
    const accepts = (count: number) => brainFormSchema.safeParse({ steps: steps(count), say: "Okay." }).success;
    expect([0, 1, 2, 3, 4].map(accepts)).toEqual([false, true, true, true, false]);
  });

  test("the form can be handed to the brain as JSON Schema", () => {
    const schema = JSON.stringify(z.toJSONSchema(brainFormSchema));
    for (const name of actionNames) expect(schema).toContain(`"${name}"`);
  });

  test("level 1 numbers agree with each other", () => {
    const { disk, logs } = level1;
    expect(logs.growthGbPerHour * logs.hoursWritten).toBe(disk.logsGb);
    expect(disk.logsGb + disk.otherGb).toBe(disk.sizeGb);
    expect(logs.growthGbPerHour * logs.usualKeepHours).toBe(90);
  });
});
