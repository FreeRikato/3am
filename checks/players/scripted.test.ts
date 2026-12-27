import { describe, expect, test } from "vitest";
import { countStars, startSecondCall } from "@/game/rules";
import { level1 } from "@/levels/level-1";
import { deleteEverything, keepFourHours, order, orderAndSayYes, stateWith } from "../helpers";

describe("engine", () => {
  test("a calm player who looks first and fixes the cause gets three stars", async () => {
    const looked = await order(stateWith(), { do: "find_big" });
    const asked = await order(looked.state, { do: "find_log_writer" });
    const quiet = await order(asked.state, { do: "turn_off_debug" });
    const { state } = await orderAndSayYes(quiet.state, keepFourHours);
    expect(countStars({ level: level1, state })).toBe(3);
  });

  test("a reckless player who deletes everything never gets three stars", async () => {
    const wiped = await orderAndSayYes(stateWith(), deleteEverything);
    const secondCall = startSecondCall({ level: level1, state: wiped.state });
    const { state } = await order(secondCall, { do: "turn_off_debug" });
    expect(countStars({ level: level1, state })).toBeLessThan(3);
  });
});
