import { describe, expect, test } from "vitest";
import { pretendServer } from "@/game/server";
import { level1 } from "@/levels/level-1";
import { diskPercent, keepFourHours, stateWith } from "../helpers";

const run = pretendServer.run;

describe("engine", () => {
  test("the terminal and the game state show the same disk", async () => {
    const deleted = await run({ level: level1, state: stateWith(), action: keepFourHours });
    const checked = await run({ level: level1, state: deleted.state, action: { do: "check_disk" } });
    expect(diskPercent(checked.state)).toBe(55);
    expect(checked.output).toContain("55%");
  });

  test("the delete shows the command from the level notes", async () => {
    const { command } = await run({ level: level1, state: stateWith(), action: keepFourHours });
    expect(command).toBe("sudo find /var/log/shop -name '*.log' -mmin +240 -delete");
  });
});
