import { describe, expect, test } from "vitest";
import { planHands, type Plan, type ScreenEvent, type Seen } from "@/components/call/hands";
import { randomFrom, seedOf } from "@/components/call/random";
import { orderAndSayYes, order, stateWith, keepFourHours } from "../helpers";

const ids = { version: 3, callId: "call-1", turn: 1, type: "screen" } as const;
const screen = (command: string, more: Partial<ScreenEvent> = {}): ScreenEvent => ({ ...ids, command, output: "out", page: null, ...more });
const df = screen("df -h /");
const tail = screen("tail -n 4 /var/log/shop/app.log");
const restart = screen("sudo systemctl restart shop");
const debugOff = screen("sudo sed -i 's/LOG_LEVEL=debug/LOG_LEVEL=info/' /etc/shop/shop.conf && sudo systemctl restart shop");
const wipe = screen("sudo find /var/log/shop -name '*.log' -mmin +240 -delete", { disk: [100, 82, 67, 55] });
const shop = screen("open shop", { page: { page: "shop", ordersWorking: false, message: "Something went wrong" } });
const chat = screen("team chat", { page: { page: "chat", text: "We are on it" } });
const nothing: Seen = { screens: [], page: null, front: "desktop" };
const SEEDS = Array.from({ length: 200 }, (_, index) => index + 1);

const plan = (screens: readonly ScreenEvent[], { seed = 1, seen = nothing, knownAt = 0, isStill = false } = {}): Plan =>
  planHands({ screens, seen, knownAt, isStill, random: randomFrom(seed) });
const typed = (beats: Plan["beats"], job = 0) =>
  beats.flatMap(({ move }) => (move.do === "type" && move.job === job ? [move.text] : []));
const doing = ({ beats }: Plan) => beats.map(({ move }) => move.do).filter((name, index, all) => name !== all[index - 1]);

describe("engine", () => {
  test("a look goes hand, window, typing, Enter, output", () => {
    expect(doing(plan([df]))).toEqual(["point", "click", "type", "enter", "result"]);
    expect(doing(plan([shop]))).toEqual(["point", "click", "type", "enter", "result"]);
    expect(doing(plan([chat]))).toEqual(["point", "click", "type", "enter", "result"]);
  });

  test("clearing logs shows every number from the event, in order, before the result", () => {
    const { beats } = plan([wipe]);
    const drops = beats.flatMap(({ move }) => (move.do === "disk" ? [move.shown] : []));
    expect(drops).toEqual([1, 2, 3, 4]);
    expect(beats.at(-1)?.move.do).toBe("result");
  });

  test("what he types always ends as the exact command, typos and all", () => {
    let typos = 0;
    for (const seed of SEEDS) {
      for (const one of [df, tail, restart, debugOff, wipe]) {
        const keys = typed(plan([one], { seed }).beats);
        expect(keys.at(-1)).toBe(one.command);
        typos += keys.filter((text) => !one.command.startsWith(text)).length;
      }
    }
    expect(typos).toBeGreaterThan(SEEDS.length / 4);
    expect(typos).toBeLessThan(SEEDS.length * 2);
  });

  test("a long command is pasted, and one he ran before comes back from history", () => {
    expect(typed(plan([wipe]).beats)[0]).toBe("sudo find /var/log/shop -name '*.log' ");
    const seen: Seen = { ...nothing, front: "terminal", screens: [tail, df].map(({ command, output }) => ({ command, output })) };
    expect(typed(plan([df], { seen }).beats)).toEqual([df.command]);
    expect(typed(plan([tail], { seen }).beats)).toEqual([df.command, tail.command]);
  });

  test("the real answer lands inside the time for its job, on every seed", () => {
    const seen: Seen = { ...nothing, front: "terminal", screens: [{ command: df.command, output: "out" }] };
    const jobs = [
      { screens: [df], from: 3000, to: 4000 },
      { screens: [tail], from: 3000, to: 4000 },
      { screens: [shop], from: 3000, to: 4000 },
      { screens: [df], seen, from: 1700, to: 2300 },
      { screens: [restart], from: 4000, to: 5000 },
      { screens: [debugOff], from: 4000, to: 5000 },
      { screens: [wipe], from: 5000, to: 6000 },
      { screens: [wipe, debugOff, df], from: 5000, to: 8000 },
    ];
    for (const seed of SEEDS) {
      for (const { screens, from, to, seen: before } of jobs) {
        for (const knownAt of [0, 1000, 1600]) {
          const { doneAt } = plan(screens, { seed, knownAt, seen: before });
          const isPressed = before !== undefined && knownAt === 1600;
          expect(doneAt).toBeGreaterThanOrEqual(from);
          expect(doneAt).toBeLessThanOrEqual(isPressed ? 2500 : to);
        }
      }
    }
  });

  test("after a slow answer he hurries, and adds little of his own", () => {
    for (const seed of SEEDS) {
      for (const knownAt of [3000, 8000]) expect(plan([df], { seed, knownAt }).doneAt - knownAt).toBeLessThan(1700);
    }
  });

  test("several commands are played in order, the next one quicker than the one before", () => {
    const { beats } = plan([tail, screen("tail -n 4 /var/log/shop/old.log"), df]);
    expect(beats.flatMap(({ move }) => (move.do === "result" ? [move.job] : []))).toEqual([0, 1, 2]);
    for (const job of [0, 1, 2]) expect(typed(beats, job).at(-1)).toBe([tail.command, "tail -n 4 /var/log/shop/old.log", df.command][job]);
    const [first = 0, second = 0] = beats.flatMap(({ at, move }) => (move.do === "result" ? [at] : []));
    const start = beats.find(({ move }) => move.do === "type")?.at ?? 0;
    expect(second - first).toBeLessThan(first - start + 400);
  });

  test("no beat is more than a second after the one before", () => {
    for (const seed of SEEDS) {
      for (const screens of [[df], [tail], [shop], [wipe], [wipe, debugOff, df]]) {
        const { beats, doneAt } = plan(screens, { seed });
        const times = [...beats.map(({ at }) => at), doneAt];
        for (const [index, at] of times.entries()) expect(at - (times[index - 1] ?? at)).toBeLessThan(1000);
      }
    }
  });

  test("two calls differ, and the same call is always the same", () => {
    const times = (seed: number) => plan([tail], { seed }).beats.map(({ at }) => at);
    expect(times(seedOf("call-a:1"))).toEqual(times(seedOf("call-a:1")));
    expect(times(seedOf("call-a:1"))).not.toEqual(times(seedOf("call-b:1")));
  });

  test("with reduced motion the pointer never travels and a command appears whole, with short pauses left in", () => {
    const { beats, doneAt } = plan([wipe], { isStill: true });
    expect(beats.some(({ move }) => move.do === "point")).toBe(false);
    expect(typed(beats)).toEqual([wipe.command]);
    expect(doneAt).toBeGreaterThan(1500);
    expect(doneAt).toBeLessThan(6000);
  });

  test("the real delete carries its disk numbers from 100 down to where it ends", async () => {
    const { diskWhileClearing } = await import("@/game/server/files");
    const { state } = await orderAndSayYes(stateWith(), keepFourHours);
    expect(diskWhileClearing(stateWith(), state)).toEqual([100, 82, 67, 55]);
    const again = await order({ ...state, outcome: null }, { do: "check_disk" });
    expect(again.events.find((event) => event.type === "screen")).toMatchObject({ output: expect.stringContaining("55%") });
  });
});
