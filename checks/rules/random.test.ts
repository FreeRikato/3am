import { describe, expect, test } from "vitest";
import { countStars, hangUp, hasWon, startCall, startSecondCall } from "@/game/rules";
import { gameEventSchema, gameStateSchema, type Action } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { diskPercent, order } from "../helpers";

function randomFrom(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 1_103_515_245 + 12_345) % 2_147_483_648;
    return value / 2_147_483_648;
  };
}

const actions: readonly Action[] = [
  { do: "delete_logs", keep_last_hours: 0 }, { do: "delete_logs", keep_last_hours: 4 },
  { do: "delete_logs", keep_last_hours: 7.9 }, { do: "delete_logs", keep_last_hours: 0.33 },
  { do: "yes" }, { do: "yes" }, { do: "yes" }, { do: "no" }, { do: "turn_off_debug" }, { do: "undo_release" },
  { do: "check_errors" }, { do: "check_disk" }, { do: "find_big" }, { do: "find_log_writer" }, { do: "restart" },
  { do: "add_disk" }, { do: "open_page", page: "graphs" }, { do: "open_page", page: "releases" },
  { do: "team_message", text: "Working on it" }, { do: "look_up", command: "du -sh /var/log/shop" },
  { do: "look_up", command: "rm -rf /" }, { do: "explain", topic: "logs" }, { do: "answer_question", about: "problem" }, { do: "wont_do", about: "database" }, { do: "unclear" },
];

describe("engine", () => {
  test.each([1, 51, 101, 151, 201, 251])("50 random calls from seed %i never break the state, delete without a yes, or win with the cause still there", async (first) => {
    const outcomes = new Set<string | null>();
    for (let seed = first; seed < first + 50; seed += 1) {
      const random = randomFrom(seed);
      const pick = () => actions[Math.floor(random() * actions.length)] ?? { do: "unclear" as const };
      let state = startCall({ level: level1, callId: `call-${seed}`, language: "english", hints: true });
      for (let count = 0; count < 25; count += 1) {
        if (state.outcome === "second_call") state = startSecondCall({ level: level1, state });
        if (state.outcome !== null) break;
        const before = state;
        const steps = Array.from({ length: 1 + Math.floor(random() * 3) }, pick);
        const result = random() < 0.02 ? hangUp({ level: level1, state, turn: state.turn + 1 }) : await order(state, steps);
        state = result.state;
        expect(gameStateSchema.parse(JSON.parse(JSON.stringify(state)))).toEqual(state);
        for (const event of result.events) expect(gameEventSchema.safeParse(event).success).toBe(true);
        if (state.disk.logsGb < before.disk.logsGb) {
          expect(before.pendingYes[0]?.do).toBe("delete_logs");
          expect(steps.some((step) => step.do === "yes")).toBe(true);
        }
        const fixed = !state.settings.debugLogging && diskPercent(state) < 100;
        if (state.outcome === "won") expect(fixed).toBe(true);
        expect(hasWon({ level: level1, state })).toBe(fixed);
        if (state.outcome === "lost") expect(countStars({ level: level1, state })).toBe(0);
      }
      outcomes.add(state.outcome);
    }
    expect([...outcomes]).toEqual(expect.arrayContaining(["won", "lost"]));
  });
});
