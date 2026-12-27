import { describe, expect, test } from "vitest";
import { pretendServer } from "@/game/server";
import type { GameState } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { order, stateWith } from "../helpers";

const run = async (command: string, state: GameState = stateWith()) =>
  (await pretendServer.run({ level: level1, state, action: { do: "look_up", command } })).output;
const appRow = (output: string) => output.split("\n").find((line) => line.includes("node"))?.trim().split(/\s+/) ?? [];

describe("engine", () => {
  test("top prints once, however it is asked", async () => {
    for (const command of ["top", "top -b", "top -d 1 -n 5"]) expect((await run(command)).match(/^top - /gm), command).toHaveLength(1);
  });

  test("ps, top and free agree with each other", async () => {
    const [, pid, cpu, memory] = appRow(await run("ps aux"));
    const top = await run("top");
    expect(appRow(top)).toEqual(expect.arrayContaining([pid, cpu, memory]));
    const [, total, , , , , available] = /^Mem:.*$/m.exec(await run("free -m"))?.[0].split(/\s+/) ?? [];
    expect(top).toMatch(new RegExp(`MiB Mem : +${total}\\.0 total`));
    expect(top).toMatch(new RegExp(` ${available}\\.0 avail Mem`));
    const rows = (await run("ps aux")).split("\n").length - 1;
    expect(top).toContain(`Tasks: ${String(rows).padStart(3)} total`);
    expect((await run("ps aux | wc -l")).trim()).toBe(String(rows + 1));
  });

  test("CPU and memory are never the problem", async () => {
    const top = await run("top");
    expect(Number(/([\d.]+) id/.exec(top)?.[1])).toBeGreaterThan(90);
    const [, total, used] = /^Mem:.*$/m.exec(await run("free -m"))?.[0].split(/\s+/).map(Number) ?? [];
    expect((used ?? 0) / (total ?? 1)).toBeLessThan(0.5);
  });

  test("the clock moves with the game, and a restart gives the app a new start", async () => {
    const later = stateWith({ clock: { elapsedSeconds: 600 } });
    expect(await run("date", later)).toContain("02:57:00");
    expect(await run("uptime", later)).toContain("02:57:00 up 41 days");
    const before = appRow(await run("ps aux", later));
    expect(before).toContain("18:47");
    for (const action of ["restart", "turn_off_debug", "undo_release"] as const) {
      const { state } = await order(stateWith(), { do: action });
      const after = appRow(await run("ps aux", state));
      expect(after, action).toContain("02:49");
      expect(after[1]).not.toBe(before[1]);
    }
  });

  test("only services that are there have a status, and folders add up", async () => {
    expect(await run("systemctl status nginx")).toBe("Unit nginx.service could not be found.");
    expect((await order(stateWith(), { do: "look_up", command: "systemctl status nginx" })).told?.facts[0]?.subtitle).toBe(level1.lines.look_up_nothing.english);
    expect(await run("systemctl status shop.service")).toContain("Orders: failing");
    expect(await run("systemctl status postgresql")).toMatch(/^postgresql\.service\n +Active: active \(running\)$/);
    expect(await run("du -sh /srv/*")).toBe("20G\t/srv/shop");
  });

  test("sorting puts the biggest first", async () => {
    const memory = (await run("ps aux --sort=-%mem")).split("\n").slice(1).map((line) => Number(line.trim().split(/\s+/)[3]));
    expect(memory.length).toBeGreaterThan(5);
    expect(memory).toEqual(memory.toSorted((one, other) => other - one));
  });
});
