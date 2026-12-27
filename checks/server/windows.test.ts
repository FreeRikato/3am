import { describe, expect, test } from "vitest";
import { startSecondCall } from "@/game/rules";
import { pretendServer } from "@/game/server";
import type { Action, GameState } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { deleteEverything, diskPercent, keepFourHours, order, orderAndSayYes, stateWith } from "../helpers";

const run = (state: GameState, action: Action) => pretendServer.run({ level: level1, state, action });

async function expectWindowsToAgree(state: GameState) {
  const percent = diskPercent(state);
  const down = percent === 100;
  const df = (await run(state, { do: "check_disk" })).output;
  expect(df).toContain(`${percent}%`);
  const used = Number(/200G\s+(\d+)G/.exec(df)?.[1]);
  const du = (await run(state, { do: "find_big" })).output;
  expect(Number(/(\d+)G\s+\/var\/log\/shop/.exec(du)?.[1]) + level1.disk.otherGb).toBe(used);
  const list = (await run(state, { do: "look_up", command: "ls -l /var/log/shop" })).output;
  expect(list).toContain(`total ${used - level1.disk.otherGb}G`);
  const graphs = await run(state, { do: "open_page", page: "graphs" });
  if (graphs.page?.page !== "graphs") throw new Error("No graph");
  expect(graphs.page.diskPercent).toBe(percent);
  expect(graphs.page.points.at(-1)?.diskPercent).toBe(percent);
  const shop = await run(state, { do: "open_page", page: "shop" });
  if (shop.page?.page !== "shop") throw new Error("No shop");
  expect(shop.page.ordersWorking).toBe(!down);
  const log = (await run(state, { do: "check_errors" })).output;
  expect(/No space left on device/.test(log)).toBe(down);
  const conf = (await run(state, { do: "look_up", command: "cat /etc/shop/shop.conf" })).output;
  expect(conf.includes("LOG_LEVEL=debug")).toBe(state.settings.debugLogging);
  const releases = await run(state, { do: "open_page", page: "releases" });
  if (releases.page?.page !== "releases") throw new Error("No releases");
  expect(releases.page.releases.filter((one) => one.live).map((one) => one.name)).toEqual([state.settings.releaseUndone ? "v41" : "v42"]);
}

describe("engine", () => {
  test("every window agrees after every action", async () => {
    const start = stateWith();
    await expectWindowsToAgree(start);
    const actions: readonly Action[] = [
      { do: "restart" }, { do: "add_disk" }, { do: "turn_off_debug" }, { do: "undo_release" }, keepFourHours,
      deleteEverything, { do: "delete_logs", keep_last_hours: 7.99 }, { do: "delete_logs", keep_last_hours: 1.3 },
    ];
    for (const action of actions) {
      const { state } = await orderAndSayYes(start, action);
      await expectWindowsToAgree(state);
      if (state.outcome !== "second_call") continue;
      let second = startSecondCall({ level: level1, state });
      for (let turn = 0; turn < 4 && second.outcome === null; turn += 1) {
        await expectWindowsToAgree(second);
        second = (await order(second, { do: "check_disk" })).state;
      }
    }
  });
});
