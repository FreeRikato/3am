import { existsSync, statSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { keywordBrain } from "@/game/brain/fake";
import { createCallDesk } from "@/game/call";
import { pretendServer } from "@/game/server";
import { gameEventSchema, type Action, type GameState } from "@/game/shapes";
import { createMemoryStore } from "@/game/store";
import { silentVoice } from "@/game/voice";
import { level1 } from "@/levels/level-1";
import { keepFourHours, order, secondCallAt, stateWith } from "../helpers";

const { divya } = level1.team;
const { pay_fails, app_retries } = level1.notes;
const play: Action = { do: "ask_team", about: "voice_notes" };
const customers: Action = { do: "ask_team", about: "customers" };
const said = ({ told }: Awaited<ReturnType<typeof order>>) => told?.facts.map(({ who, spokenIn, subtitle }) => `${who}, ${spokenIn}: ${subtitle}`) ?? [];
const filled = (text: string) => text.replace("{since}", "2:27");

async function ask(state: GameState, ...orders: readonly Action[]) {
  const all: string[][] = [];
  for (const one of orders) {
    const result = await order(state, one);
    ({ state } = result);
    all.push(said(result));
  }
  return { state, all };
}

describe("engine", () => {
  test("asking what customers are saying plays one note, then Divya says what it means", async () => {
    const { all, state } = await ask(stateWith(), play, play, play, play);
    expect(all[0]).toEqual([`customer, telugu: ${pay_fails.english}`, `divya, hindi: ${filled(pay_fails.means.english)}`]);
    expect(all[1]?.[0]).toMatch(/^customer, bengali/);
    expect(all[2]?.[0]).toMatch(/^customer, marathi/);
    expect(all[3]).toEqual([`divya, hindi: ${divya.no_more_notes.english}`]);
    expect(state.notes.played).toHaveLength(3);
  });

  test("in the second call the note about the app retrying comes first", async () => {
    expect((await ask(secondCallAt(70), play)).all[0]?.[0]).toBe(`customer, marathi: ${app_retries.english}`);
  });

  test("Divya offers a note once, and a yes to her plays it", async () => {
    const { all, state } = await ask(stateWith(), customers, { do: "yes" }, customers);
    expect(all[0]?.at(-1)).toBe(`divya, hindi: ${divya.offer_note.english}`);
    expect(all[1]?.[0]).toMatch(/^customer, telugu/);
    expect(all[2]?.join(" ")).not.toContain(divya.offer_note.english);
    expect(state.disk).toEqual(stateWith().disk);
  });

  test("while Selvam waits for a yes she plays and offers nothing, so a yes can only be his", async () => {
    const waiting = (await order(stateWith(), keepFourHours)).state;
    for (const about of [play, customers]) {
      const result = await order(waiting, about);
      expect(said(result)).toEqual([`divya, hindi: ${filled(divya.customers_down.english)}`, `selvam, english: ${level1.lines.still_waiting.english}`]);
      expect(result.state.offered).toBeNull();
      expect(result.state.notes).toEqual({ offered: false, played: [] });
    }
  });

  test("each note has a small recording in the repo, and it is what the player hears, even without Sarvam", async () => {
    const store = createMemoryStore();
    const desk = createCallDesk({ level: level1, brain: keywordBrain, voice: silentVoice, server: pretendServer, store });
    await Array.fromAsync(desk.answer({ do: "start", callId: "call-1", language: "tamil", hints: true }));
    for (const [index, { spokenIn }] of Object.values(level1.notes).entries()) {
      const path = `src/levels/notes/${spokenIn}.mp3`;
      expect(existsSync(path)).toBe(true);
      expect(statSync(path).size).toBeLessThan(40_000);
      const events = await Array.fromAsync(desk.answer({ do: "say", callId: "call-1", turn: index + 1, text: "What are customers saying?" }));
      for (const event of events) expect(gameEventSchema.parse(event)).toEqual(event);
      expect(events.filter(({ type }) => type === "line" || type === "voice").map(({ type }) => type)).toEqual(["line", "voice", "line"]);
      expect(events.find((event) => event.type === "voice")?.audio.length).toBeGreaterThan(10_000);
    }
  });

  test("every note agrees with the level's own facts", () => {
    expect(pay_fails.means.english).toContain("{since}");
    expect(level1.ordersStoppedMinutesBefore).toBe(20);
    for (const { text, english } of Object.values(level1.notes)) expect(`${text} ${english}`).not.toMatch(/\d|debug|disk|logs?\b/i);
  });
});
