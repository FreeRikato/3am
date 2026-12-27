import { describe, expect, test } from "vitest";
import { hasWon, startCall } from "@/game/rules";
import { level1 } from "@/levels/level-1";
import { deleteEverything, keepFourHours, order, orderAndSayYes, outcomeOf } from "../helpers";

const start = () => startCall({ level: level1, callId: "call-1", language: "english", hints: true });
const actionFor = { delete_logs: keepFourHours, turn_off_debug: { do: "turn_off_debug" }, undo_release: { do: "undo_release" } } as const;
const isFix = (name: string): name is keyof typeof actionFor => name in actionFor;

describe("engine", () => {
  test("the app is broken at the start", async () => {
    const { told } = await order(start(), { do: "open_page", page: "shop" });
    expect(told?.facts[0]?.subtitle).toBe(level1.lines.page_shop_down.english);
    expect(hasWon({ level: level1, state: start() })).toBe(false);
  });

  test("every clue can be found", async () => {
    for (const { foundBy, line } of level1.clues) {
      const action = foundBy === "open_page" ? ({ do: foundBy, page: "releases" } as const) : ({ do: foundBy } as never);
      const { told } = await order(start(), action);
      const words = level1.lines[line].english.replace("{logs}", "180").replace("{size}", "200");
      expect(told?.facts[0]?.subtitle).toBe(words);
    }
  });

  test("each way to win wins", async () => {
    for (const way of level1.waysToWin) {
      const steps = way.filter(isFix).map((name) => actionFor[name]);
      expect(steps).toHaveLength(way.length);
      expect(outcomeOf(await orderAndSayYes(start(), steps))).toBe("won");
    }
  });

  test("the tempting wrong fixes do not win", async () => {
    for (const wrong of [keepFourHours, deleteEverything, { do: "restart" }, { do: "add_disk" }] as const) {
      const { state } = await orderAndSayYes(start(), wrong);
      expect(hasWon({ level: level1, state })).toBe(false);
    }
  });

  test("the first call's opening does not give away the cause", () => {
    const { karthik, divya } = level1.team;
    for (const opening of [karthik.opening_first, ...Object.values(divya.opening_first)]) expect(opening).not.toMatch(/log|debug|release|disk/i);
  });
});
