import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openResults } from "../../scripts/results";

const cleanCopy = () => join(mkdtempSync(join(tmpdir(), "results-")), ".sarvam");
const game = { player: "calm", run: 0, stars: 3 };

describe("scaffold", () => {
  test("a clean copy with no results folder can save", () => {
    const folder = cleanCopy();
    openResults({ folder, stamp: "a", resume: false }).save([game]);
    expect(openResults({ folder, stamp: "a", resume: true }).before).toEqual([game]);
  });

  test("resuming with nothing saved starts from the first game", () => {
    expect(openResults({ folder: cleanCopy(), stamp: "a", resume: true }).before).toEqual([]);
  });

  test("results from other code are never resumed", () => {
    const folder = cleanCopy();
    openResults({ folder, stamp: "a", resume: false }).save([game]);
    expect(() => openResults({ folder, stamp: "b", resume: true })).toThrow(/other code/);
  });

  test("a new run forgets the old results before its first game ends", () => {
    const folder = cleanCopy();
    openResults({ folder, stamp: "a", resume: false }).save([game]);
    openResults({ folder, stamp: "a", resume: false });
    expect(openResults({ folder, stamp: "a", resume: true }).before).toEqual([]);
  });
});
