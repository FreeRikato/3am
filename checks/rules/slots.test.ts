import { describe, expect, test } from "vitest";
import { createFakeBrain } from "@/game/brain/fake";
import { notBuilt, NotBuiltError } from "@/game/not-built";
import { fakeServer } from "@/game/server/fake";
import { pretendVoice } from "@/game/voice/fake";
import { level1 } from "@/levels/level-1";
import { fillForm, keepFourHours, stateWith } from "../helpers";

const state = stateWith();

describe("scaffold", () => {
  test("an unbuilt part says so by name", () => {
    expect(() => notBuilt("voice")).toThrow(NotBuiltError);
    expect(() => notBuilt("voice")).toThrow("Not built yet: voice");
  });

  test("the fake brain gives the form it was told to give", async () => {
    const brain = createFakeBrain({ "Delete the old logs": fillForm(keepFourHours) });
    const input = { level: level1, state };
    expect(await brain.understand({ ...input, heard: "Delete the old logs" })).toEqual(fillForm(keepFourHours));
    expect((await brain.understand({ ...input, heard: "constructor" })).steps).toEqual([{ do: "unclear" }]);
    const example = { text: "Disk full ஆயிடுச்சு", subtitle: "The disk is full" };
    expect(await brain.writeLine({ ...input, who: "selvam", heard: "", example })).toEqual(example);
  });

  test("the fake server answers and changes nothing", async () => {
    const result = await fakeServer.run({ level: level1, state, action: keepFourHours });
    expect(result).toEqual({ state, command: "fake delete_logs", output: "ok" });
  });

  test("the pretend voice hears what it is told and answers with a sound", async () => {
    const hearing = { audio: new Uint8Array(1), seconds: 1, language: "tamil", pretendText: "Disk full ஆயிடுச்சு" } as const;
    expect(await pretendVoice.hear(hearing)).toBe("Disk full ஆயிடுச்சு");
    expect(await pretendVoice.speak({ who: "selvam", text: "Hi", language: "tamil" })).toMatchObject({ mimeType: "audio/wav" });
  });
});
