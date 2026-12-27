import { describe, expect, test } from "vitest";
import { lineIsTrue } from "@/game/rules";
import { languageSchema, type GameState } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { deleteEverything, diskWithLogs, keepFourHours, order, secondCallAt, stateWith } from "../helpers";

const full = stateWith();
const cleared = stateWith({ disk: diskWithLogs(90) });
const quiet = { debugLogging: false, releaseUndone: false };

const says = (state: GameState, subtitle: string, text = subtitle, facts = "", ran: readonly "delete_logs"[] = []) =>
  lineIsTrue({ level: level1, state, line: { text, subtitle }, told: { facts: [{ text: facts, subtitle: facts }], ran }, heard: "" });

describe("engine", () => {
  test("a delete that has not happened is never claimed, in any language", () => {
    expect(says(full, "I deleted the old logs.")).toBe(false);
    expect(says(full, "Cleared it all.")).toBe(false);
    const tamil = { ...full, language: "tamil" } as const;
    expect(says(tamil, "Okay.", "பழைய logs delete பண்ணிட்டேன்.")).toBe(false);
    const hindi = { ...full, language: "hindi" } as const;
    expect(says(hindi, "Okay.", "पुराने logs delete कर दिए।")).toBe(false);
    expect(says(cleared, "I deleted the old logs.", undefined, "", ["delete_logs"])).toBe(true);
  });

  test("a false claim is caught when English words are written in Tamil or Hindi letters", () => {
    const tamil = { ...full, language: "tamil" } as const;
    const hindi = { ...full, language: "hindi" } as const;
    expect(says(tamil, "Okay.", "பழைய லாக்ஸ் டெலிட் பண்ணிட்டேன்.")).toBe(false);
    expect(says(tamil, "Okay.", "ஆர்டர்ஸ் வருது.")).toBe(false);
    expect(says(tamil, "Okay.", "டீபக் லாகிங் ஆன்ல இருக்கு.")).toBe(false);
    expect(says(hindi, "Okay.", "पुराने लॉग्स डिलीट कर दिए।")).toBe(false);
    expect(says(hindi, "Okay.", "ऑर्डर्स आ रहे हैं।")).toBe(false);
    expect(says({ ...cleared, language: "tamil" }, "Okay.", "டிஸ்க் ஃபுல் ஆயிடுச்சு.")).toBe(false);
    expect(says(tamil, "Okay.", "டிஸ்க் ஃபுல் ஆயிடுச்சு.")).toBe(true);
  });

  test("a wrong claim about orders, debug logging or the fix is refused", () => {
    expect(says(full, "Orders are coming in now.")).toBe(false);
    expect(says(cleared, "Orders are coming in now.")).toBe(true);
    expect(says(cleared, "Nobody can order.")).toBe(false);
    expect(says(cleared, "Debug logging is off now.", undefined, "debug")).toBe(false);
    expect(says({ ...cleared, settings: quiet }, "Debug logging is off now.", undefined, "debug")).toBe(true);
    expect(says(cleared, "It's fixed.")).toBe(false);
    expect(says(full, "I restarted it.")).toBe(false);
  });

  test("the cause is not given away when the facts do not mention it", () => {
    expect(says(full, "Maybe debug logging is on.")).toBe(false);
    expect(says(full, "Maybe it was the release.")).toBe(false);
  });

  test("numbers need to match, in digits, in the right unit", () => {
    expect(says(cleared, "Disk is at 55 percent.")).toBe(true);
    expect(says(cleared, "Disk is at 90 percent.")).toBe(false);
    expect(says(cleared, "90 GB of logs.")).toBe(true);
    expect(says(cleared, "Fifty percent.")).toBe(false);
    expect(says(cleared, "It crashed 17 times.")).toBe(false);
  });

  test("the line has to be in the player's language", () => {
    expect(says({ ...cleared, language: "tamil" }, "The disk is fine", "The disk is fine")).toBe(false);
    expect(says({ ...cleared, language: "english" }, "The disk is fine", "Disk நல்லா இருக்கு")).toBe(false);
  });

  test("the level's own lines always pass their own check", async () => {
    const orders = [
      { do: "check_errors" }, { do: "check_disk" }, { do: "find_big" }, { do: "find_log_writer" },
      { do: "turn_off_debug" }, { do: "undo_release" }, { do: "restart" }, { do: "add_disk" },
      { do: "yes" }, { do: "no" }, { do: "answer_question", about: "problem" }, { do: "answer_question", about: "deleting" }, { do: "answer_question", about: "time" },
      { do: "answer_question", about: "next_step" }, { do: "look_up", command: "grep -c ERROR /var/log/shop/app.log" }, { do: "look_up", command: "cat /nothing" },
      { do: "off_topic" }, { do: "unclear" },
      { do: "ask_team", about: "customers" }, { do: "ask_team", about: "orders" }, { do: "ask_team", about: "client" },
      { do: "wont_do", about: "database" }, { do: "wont_do", about: "cache" }, { do: "wont_do", about: "retries" }, { do: "wont_do", about: "other" },
      { do: "open_page", page: "shop" }, { do: "open_page", page: "graphs" }, { do: "open_page", page: "releases" },
      { do: "team_message", text: "Hi" }, { do: "look_up", command: "ls /" }, { do: "look_up", command: "rm x" },
      { do: "explain", topic: "debug_logging" }, { do: "explain", topic: "disk" }, keepFourHours, deleteEverything,
    ] as const;
    const waiting = stateWith({ turn: 1, pendingYes: [keepFourHours] });
    const starts = [full, cleared, waiting, { ...waiting, pendingYes: [deleteEverything] }, secondCallAt(70), { ...cleared, settings: quiet }];
    for (const language of languageSchema.options) {
      for (const state of starts) {
        for (const action of orders) {
          const result = await order({ ...state, language }, action);
          const { told } = result;
          if (!told) throw new Error("Nothing was told");
          for (const who of new Set(told.facts.map((fact) => fact.who))) {
            if (who === "customer") continue;
            const facts = told.facts.filter((fact) => fact.who === who);
            const line = { text: facts.map((one) => one.text).join(" "), subtitle: facts.map((one) => one.subtitle).join(" ") };
            expect(line.text).not.toMatch(/[{}]/);
            expect(lineIsTrue({ level: level1, state: result.state, who, line, told: { ...told, facts }, heard: "" }), `${action.do}: ${line.text} / ${line.subtitle}`).toBe(true);
          }
        }
      }
    }
  });
});
