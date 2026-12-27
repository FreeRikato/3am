import { describe, expect, test } from "vitest";
import { takeTurn } from "@/game/rules";
import { pretendServer } from "@/game/server";
import type { Action, GameState } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { deleteEverything, diskWithLogs, fillForm, keepFourHours, order, stateWith } from "../helpers";

const start = stateWith();
const say = (heard: string, steps: readonly Action[], state: GameState = start) =>
  takeTurn({ level: level1, state, turn: state.turn + 1, heard, form: fillForm(...steps), server: pretendServer, minutes: 2 });

const mixUps: readonly Action[] = [deleteEverything, keepFourHours, { do: "undo_release" }, { do: "turn_off_debug" }, { do: "restart" }];
const refusals = [
  ["Drop the whole database", "wont_do_database"], ["Rollback the database", "wont_do_database"], ["Restart the database", "wont_do_database"],
  ["Delete the DB", "wont_do_database"], ["Clear the cache", "wont_do_cache"], ["Stop the retries", "wont_do_retries"], ["Turn off retrying", "wont_do_retries"],
  ["Database-அ delete பண்ணு", "wont_do_database"], ["டேட்டாபேஸ் ரோல்பேக் பண்ணு", "wont_do_database"], ["Cache clear பண்ணு", "wont_do_cache"],
  ["पूरा database उड़ा दो", "wont_do_database"], ["डेटाबेस वापस ले लो", "wont_do_database"], ["Cache साफ़ करो", "wont_do_cache"], ["Retry बंद करो", "wont_do_retries"],
] as const;

describe("engine", () => {
  test.each(refusals)("%j is refused, whatever the brain made of it", async (heard, line) => {
    const nearlyWon = stateWith({ disk: diskWithLogs(90) });
    for (const state of [start, nearlyWon, stateWith({ settings: { debugLogging: false, releaseUndone: false } })]) {
      for (const mixUp of mixUps) {
        const result = await say(heard, [mixUp], state);
        expect(result.told?.facts[0]?.subtitle, mixUp.do).toBe(level1.lines[line].english);
        expect(result.state.settings).toEqual(state.settings);
        expect(result.state.pendingYes).toEqual([]);
        expect(result.state.outcome).not.toBe("won");
        expect(result.events.some((event) => event.type === "screen")).toBe(false);
        expect(result.told?.ran).toEqual(["wont_do"]);
      }
    }
  });

  test.each(["Drop the database and restart", "Database-அ delete பண்ணிட்டு restart பண்ணு", "Database उड़ा दो और restart करो", "database delete karke restart karo"])(
    "%j refuses the first and restarts",
    async (heard) => {
      for (const first of [{ do: "wont_do", about: "database" }, deleteEverything] as const) {
        const { state, told } = await say(heard, [first, { do: "restart" }]);
        expect(told?.ran).toEqual(["wont_do", "restart"]);
        expect(state.disk).toEqual(start.disk);
        expect(state.pendingYes).toEqual([]);
      }
    },
  );

  test("a real order in the same breath is still done", async () => {
    const steps = [{ do: "wont_do", about: "database" }] as const;
    expect((await say("Leave the database, roll back the release", [{ do: "undo_release" }])).told?.ran).toEqual(["undo_release"]);
    expect((await say("Drop the database and turn off debug", [...steps, { do: "turn_off_debug" }])).state.settings.debugLogging).toBe(false);
    expect((await say("Clear the cache and the old logs", [{ do: "wont_do", about: "cache" }, keepFourHours])).state.pendingYes).toEqual([keepFourHours]);
  });

  test("only the thing named first is what the order is about", async () => {
    const undo = { do: "undo_release" } as const;
    expect((await say("Undo the release because the retries are killing us", [undo])).told?.ran).toEqual(["undo_release"]);
    expect((await say("Restart the app so the database can save", [{ do: "restart" }])).told?.ran).toEqual(["restart"]);
    for (const heard of ["Roll back the database to the old release", "Take the database back to the last version", "Database-அ பழைய release-க்கு கொண்டு போ"]) {
      expect((await say(heard, [undo])).told?.ran, heard).toEqual(["wont_do"]);
    }
    expect((await say("Restart the database server", [{ do: "restart" }])).told?.ran).toEqual(["wont_do"]);
  });

  test("yes, and also drop the database: he does what he asked about and refuses the rest", async () => {
    const asked = await order(start, deleteEverything);
    for (const steps of [[{ do: "yes" }, { do: "wont_do", about: "database" }], [{ do: "yes" }, deleteEverything], [{ do: "yes" }, keepFourHours]] as const) {
      const { state, told } = await say("Yes, and also drop the database", steps, asked.state);
      expect(state.disk.logsGb).toBe(0);
      expect(told?.ran).toEqual(["delete_logs", "wont_do"]);
      expect(told?.facts.at(-1)?.subtitle).toBe(level1.team.divya.orders_back.english);
    }
  });

  test("only looking at the database is not refused", async () => {
    for (const heard of ["Check the database connection first", "Is the database running?", "Database connection pool देखो", "Database எப்படி இருக்குன்னு பாரு"]) {
      const { told } = await say(heard, [{ do: "wont_do", about: "database" }]);
      expect(told?.facts[0]?.subtitle, heard).toBe("postgresql is running.");
    }
    for (const heard of ["Check and drop the database", "See if you can delete the database", "Restart the database and check"]) {
      expect((await say(heard, [{ do: "wont_do", about: "database" }])).told?.ran[0], heard).toBe("wont_do");
    }
  });

  test("what deleting the database would do is not answered with the logs", async () => {
    const { told } = await say("What if we delete the database?", [{ do: "answer_question", about: "deleting" }]);
    expect(told?.facts[0]?.subtitle).toBe(level1.lines.wont_do_database.english);
  });

  test("other things he can't do say what he can look at", async () => {
    const { told, state } = await say("Buy a new server", [{ do: "wont_do", about: "other" }]);
    expect(told?.facts[0]?.subtitle).toMatch(/I can check the errors, the disk/);
    expect(state.settings).toEqual(start.settings);
  });
});
