import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createSarvamBrain, type Brain } from "@/game/brain";
import { keywordBrain } from "@/game/brain/fake";
import { createGame } from "@/game/play";
import { countStars } from "@/game/rules";
import { createSarvam } from "@/game/sarvam/client";
import { openPurse } from "@/game/sarvam/purse";
import { pretendServer } from "@/game/server";
import { gameEventSchema, type GameEvent } from "@/game/shapes";
import { createMemoryStore } from "@/game/store";
import { level1 } from "@/levels/level-1";
import { fillForm } from "../helpers";

const callId = "call-1";

function setUp(brain: Brain = keywordBrain) {
  const store = createMemoryStore();
  return { store, game: createGame({ level: level1, brain, server: pretendServer, store }) };
}

async function playAll(orders: readonly string[], brain?: Brain) {
  const { game, store } = setUp(brain);
  const events: GameEvent[] = [...(await game.start({ callId, language: "english" }))];
  for (const heard of orders) {
    const turn = ((await store.load({ callId }))?.turn ?? 0) + 1;
    events.push(...(await game.say({ callId, turn, heard })));
    if ((await store.load({ callId }))?.outcome === "second_call") events.push(...(await game.pickUpAgain({ callId })));
  }
  const state = await store.load({ callId });
  if (!state) throw new Error("No save");
  return { events, state, game, store };
}

const outcomes = (events: readonly GameEvent[]) => events.flatMap((event) => (event.type === "ended" ? [event.outcome] : []));

afterEach(() => vi.restoreAllMocks());

describe("engine", () => {
  test("a typed call wins with three stars", async () => {
    const { events, state } = await playAll(["What errors?", "What's writing so much?", "Turn it off, then clear the logs", "Yes"]);
    expect(outcomes(events)).toEqual(["won"]);
    expect(countStars({ level: level1, state })).toBe(3);
  });

  test("a typed call reaches the second call, then wins", async () => {
    const { events, state } = await playAll(["Delete the old logs", "Yes", "Turn off debug logging"]);
    expect(outcomes(events)).toEqual(["second_call", "won"]);
    expect(events.some((event) => event.type === "line" && event.subtitle.includes("64 percent"))).toBe(true);
    expect(state.part).toBe(2);
  });

  test("a typed call loses when the second call runs out of time", async () => {
    const { events, state } = await playAll(["Delete the old logs", "Yes", ...Array.from({ length: 13 }, () => "Any errors?")]);
    expect(outcomes(events)).toEqual(["second_call", "lost"]);
    expect(countStars({ level: level1, state })).toBe(0);
  });

  test("hanging up while orders are down loses", async () => {
    const { game } = await playAll(["Any errors?"]);
    expect(outcomes(await game.hangUp({ callId, turn: 2 }))).toEqual(["lost"]);
  });

  test("hanging up on a call that is already won or lost still gives its report, and changes nothing", async () => {
    for (const [said, outcome] of [
      [["Turn off debug logging, then delete the old logs", "Yes"], "won"],
      [["Delete the old logs", "Yes", ...Array.from({ length: 13 }, () => "Any errors?")], "lost"],
    ] as const) {
      const { game, events, state } = await playAll([...said]);
      const again = await game.hangUp({ callId, turn: 1 });
      expect(outcomes(again)).toEqual([outcome]);
      expect(again.find(({ type }) => type === "review")).toEqual(events.findLast(({ type }) => type === "review"));
      expect(again.find(({ type }) => type === "state")).toMatchObject({ state });
    }
  });

  test("picking up the second call twice opens the same call, with no time lost", async () => {
    const { game } = await playAll(["Delete the old logs", "Yes"]);
    const state = (events: readonly GameEvent[]) => events.find(({ type }) => type === "state");
    const first = state(await game.pickUpAgain({ callId }));
    expect(first).toBeDefined();
    expect(state(await game.pickUpAgain({ callId }))).toEqual(first);
  });

  test("every event fits the shape and carries the call and turn", async () => {
    const { events } = await playAll(["Show me the graph", "run cat /etc/shop/shop.conf", "Delete everything", "Yes"]);
    for (const event of events) expect(gameEventSchema.parse(event)).toEqual(event);
  });

  test("one turn sent twice at once applies once", async () => {
    const { game, store } = await playAll([]);
    const sent = [1, 2].map(() => game.say({ callId, turn: 1, heard: "Turn off debug logging" }));
    const [first, second] = await Promise.all(sent);
    expect([first?.length === 0, second?.length === 0].filter(Boolean)).toHaveLength(1);
    expect((await store.load({ callId }))?.turn).toBe(1);
    expect(await game.say({ callId, turn: 1, heard: "Delete everything" })).toEqual([]);
  });

  test("Rewind plays on from a save made before the mistake", async () => {
    const { store, game } = await playAll(["What's writing so much?", "Delete everything", "Yes"]);
    const earlier = await store.load({ callId, turn: 1 });
    if (!earlier) throw new Error("No save");
    await store.save({ ...earlier, callId: "call-2" });
    await game.say({ callId: "call-2", turn: 2, heard: "Turn it off, then clear the logs" });
    expect(outcomes(await game.say({ callId: "call-2", turn: 3, heard: "yes" }))).toEqual(["won"]);
    const state = await store.load({ callId: "call-2" });
    expect(state && countStars({ level: level1, state })).toBe(3);
  });

  test("an order the brain took for a yes is asked about again, so he never gets stuck on it", async () => {
    const understand = vi.fn<Brain["understand"]>(async (input) => (input.onlyOrders ? keywordBrain.understand(input) : fillForm({ do: "yes" })));
    const stubborn: Brain = { ...keywordBrain, understand };
    const answers = async (...orders: readonly string[]) =>
      (await playAll(orders, stubborn)).events.flatMap((event) => (event.type === "line" && event.turn > 0 ? [event.subtitle] : []));
    expect(await answers("Yes, restart the server", "ஆமா, restart பண்ணு")).toEqual([level1.lines.restarted_full.english, level1.lines.restarted_full.english]);
    expect(await answers("Yes, the thing with the stuff")).toEqual([level1.lines.next_step.english]);
    understand.mockClear();
    expect(await answers("Yes", "ஆமா பண்ணு", "ठीक है, कर दो", "Yes, go ahead")).toEqual(Array.from({ length: 4 }, () => level1.lines.nothing_waiting.english));
    expect(understand).toHaveBeenCalledTimes(4);
  });

  test("a made up line is replaced by the level's own line", async () => {
    const liar: Brain = { ...keywordBrain, writeLine: async () => ({ text: "I deleted the logs. 12 percent.", subtitle: "I deleted the logs. 12 percent." }) };
    const { events } = await playAll(["How is the disk?"], liar);
    const said = events.filter((event) => event.type === "line" && event.turn === 1);
    expect(said).toMatchObject([{ subtitle: level1.lines.disk_full.english }]);
  });

  test("CPU and memory are always answered in the level's own words", async () => {
    const writeLine = vi.fn(keywordBrain.writeLine);
    const { events } = await playAll(["Check the CPU", "run free -h", "run uptime"], { ...keywordBrain, writeLine });
    expect(writeLine).not.toHaveBeenCalled();
    expect(events).toContainEqual(expect.objectContaining({ type: "line", subtitle: level1.lines.look_up_health.english }));
  });

  test("the question before a delete is always the level's own words", async () => {
    const writeLine = vi.fn(keywordBrain.writeLine);
    const { events } = await playAll(["Delete everything"], { ...keywordBrain, writeLine });
    expect(writeLine).not.toHaveBeenCalled();
    expect(events).toContainEqual(expect.objectContaining({ type: "line", subtitle: level1.lines.ask_delete_all.english }));
  });

  test("the key is never in a save, an event or a log", async () => {
    const key = "pretend-key-123";
    const logged: unknown[] = [];
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation((...words: unknown[]) => void logged.push(words));
    }
    const replies = [JSON.stringify(fillForm({ do: "check_disk" })), JSON.stringify({ text: key, subtitle: "55 " + key })];
    const send = async () => {
      const content = replies.shift();
      return content ? Response.json({ choices: [{ message: { content } }], echoed: key }) : new Response(key, { status: 500 });
    };
    const purse = openPurse({ folder: mkdtempSync(join(tmpdir(), "purse-")) });
    const { events, state } = await playAll(["How is the disk?"], createSarvamBrain({ sarvam: createSarvam({ key, purse, fetch: send }) }));
    expect(JSON.stringify([events, state, logged])).not.toContain(key);
  });
});
