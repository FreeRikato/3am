import { describe, expect, test } from "vitest";
import { hintIn } from "@/components/call/hint-words";
import { STEPS } from "@/components/call/next-step";
import { createFakeBrain } from "@/game/brain/fake";
import { createCallDesk, type CallOrder } from "@/game/call";
import { pretendServer } from "@/game/server";
import { OUR_NAMES, teamNamesSchema, withOurNames, withTheirNames, type BrainForm, type GameEvent, type Language, type TeamNames } from "@/game/shapes";
import { MORE_LANGUAGES, SCRIPT_OF } from "@/game/shapes/talk";
import { createMemoryStore } from "@/game/store";
import { pretendVoice } from "@/game/voice/fake";
import { level1 } from "@/levels/level-1";

const names: TeamNames = { karthik: "Asha", selvam: "Ravi Kumar", divya: "மீனா" };
const form = (...steps: BrainForm["steps"]): BrainForm => ({ steps, say: "order" });
const IN_ENGLISH: Readonly<Record<string, string>> = { "ಹೌದು": "yes", "ಬೇಡ": "no", "ಅಳಿಸು": "Delete the old logs" };

function setUp() {
  const understood: string[] = [];
  const spoken: string[] = [];
  const known = createFakeBrain({
    "Selvam, how full is the disk?": form({ do: "check_disk" }),
    "Delete the old logs": form({ do: "delete_logs", keep_last_hours: 4 }),
    yes: form({ do: "yes" }),
    no: form({ do: "no" }),
  });
  const brain = {
    ...known,
    understand: async (input: Parameters<typeof known.understand>[0]) => {
      understood.push(input.heard);
      return known.understand(input);
    },
    inEnglish: async ({ heard }: { readonly heard: string }) => IN_ENGLISH[heard] ?? heard,
  };
  const voice = {
    ...pretendVoice,
    speak: async (line: Parameters<typeof pretendVoice.speak>[0]) => {
      spoken.push(line.text);
      return pretendVoice.speak(line);
    },
  };
  const store = createMemoryStore();
  const desk = createCallDesk({ level: level1, brain, voice, server: pretendServer, store });
  const ask = async (order: CallOrder): Promise<readonly GameEvent[]> => {
    const events: GameEvent[] = [];
    for await (const event of desk.answer(order)) events.push(event);
    return events;
  };
  return { ask, understood, spoken, saved: () => store.load({ callId: "c" }) };
}

const start = (language: Language, called?: TeamNames): CallOrder => ({ do: "start", callId: "c", language, hints: true, names: called });
const say = (turn: number, text: string): CallOrder => ({ do: "say", callId: "c", turn, text });
const linesIn = (events: readonly GameEvent[]) => events.flatMap((event) => (event.type === "line" ? [event] : []));

describe("the team's names", () => {
  test("their names are shown and spoken, and the game still hears ours", async () => {
    const { ask, understood, spoken } = setUp();
    const opening = linesIn(await ask(start("english", names)));
    expect(opening[0]?.text).toContain("Ravi Kumar and மீனா are here too");
    await ask(say(1, "ravi kumar, how full is the disk?"));
    expect(understood).toEqual(["Selvam, how full is the disk?"]);
    expect(spoken.join(" ")).not.toMatch(/Selvam|Karthik|Divya/);
  });

  test("swapped names stay with the right person", () => {
    const swapped = { karthik: "Selvam", selvam: "Karthik", divya: "Divya" };
    expect(withTheirNames(swapped, "Karthik asked Selvam.")).toBe("Selvam asked Karthik.");
    expect(withOurNames(swapped, "karthik, check the disk")).toBe("Selvam, check the disk");
  });

  test("a short name never changes a longer word", () => {
    const short = { karthik: "Dis", selvam: "Lo", divya: "Al" };
    expect(withOurNames(short, "Lo, delete all the logs on the disk")).toBe("Selvam, delete all the logs on the disk");
  });

  test("odd and shared names are refused", () => {
    for (const odd of ["", " ", "a.b", "<b>", "x".repeat(15), "(.*)", "two  gaps"]) {
      expect(teamNamesSchema.safeParse({ ...OUR_NAMES, divya: odd }).success, JSON.stringify(odd)).toBe(false);
    }
    expect(teamNamesSchema.safeParse({ ...OUR_NAMES, divya: "selvam" }).success).toBe(false);
  });
});

describe("eight more languages", () => {
  test.each(MORE_LANGUAGES)("in %s a delete waits for a real yes, and a no keeps the logs", async (language) => {
    const { ask, saved } = setUp();
    await ask(start(language));
    const asked = linesIn(await ask(say(1, "ಅಳಿಸು")));
    expect(asked.some(({ who, spokenIn, text }) => who === "selvam" && spokenIn === language && SCRIPT_OF[language].test(text))).toBe(true);
    expect((await saved())?.pendingYes).toHaveLength(1);
    await ask(say(2, "ಬೇಡ"));
    expect(await saved()).toMatchObject({ pendingYes: [], disk: { logsGb: level1.disk.logsGb } });
    await ask(say(3, "ಅಳಿಸು"));
    await ask(say(4, "ಹೌದು"));
    expect((await saved())?.disk.logsGb).toBeLessThan(level1.disk.logsGb);
  });

  test("what the player said is shown in their own words", async () => {
    const { ask } = setUp();
    await ask(start("kannada"));
    expect((await ask(say(1, "ಅಳಿಸು"))).find((event) => event.type === "heard")).toMatchObject({ text: "ಅಳಿಸು" });
  });

  test.each(MORE_LANGUAGES)("every line and hint exists in %s", (language) => {
    for (const words of Object.values(level1.lines)) expect(words[language], words.english).toMatch(SCRIPT_OF[language]);
    for (const { say: words } of Object.values(STEPS)) expect(hintIn(words, language), words.english).toMatch(SCRIPT_OF[language]);
  });
});
