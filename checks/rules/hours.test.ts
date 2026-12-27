import { describe, expect, test } from "vitest";
import { hoursText } from "@/game/rules/hours";
import { languageSchema } from "@/game/shapes";
import { diskWithLogs, order, orderAndSayYes, stateWith } from "../helpers";

const keep = (hours: number) => ({ do: "delete_logs", keep_last_hours: hours }) as const;

async function said(language: "tamil" | "hindi" | "english", hours: number) {
  const start = stateWith({ language });
  const asked = await order(start, keep(hours));
  const done = await orderAndSayYes(start, keep(hours));
  const again = await orderAndSayYes({ ...done.state, outcome: null, disk: diskWithLogs(0) }, keep(hours));
  return [asked, done, again].map(({ told }) => told?.facts[0]?.text ?? "");
}

describe("engine", () => {
  test("half an hour and one hour are said the way people say them", async () => {
    expect(await said("english", 0.5)).toEqual([
      expect.stringContaining("the last half hour of logs"),
      expect.stringContaining("kept the last half hour."),
      expect.stringContaining("older than half an hour,"),
    ]);
    expect(await said("english", 1)).toEqual([
      expect.stringContaining("the last hour of logs"),
      expect.stringContaining("kept the last hour."),
      expect.stringContaining("older than an hour,"),
    ]);
    for (const line of await said("tamil", 0.5)) expect(line).toContain("அரை மணி நேர");
    for (const line of await said("tamil", 1)) expect(line).toContain("ஒரு மணி நேர");
    for (const line of await said("hindi", 0.5)) expect(line).toContain("आधे घंटे");
    for (const line of await said("hindi", 1)) expect(line).toContain("एक घंटे");
  });

  test("no number of hours is ever read out as a raw fraction", async () => {
    for (const language of languageSchema.options) {
      for (const hours of [0.1, 1 / 6, 0.25, 0.5, 1, 1 / 0.6]) {
        for (const line of await said(language, hours)) expect(line).not.toMatch(/\b0\.\d|\d\.\d\d|\b1 hours/);
      }
    }
    expect(hoursText({ hours: 1 / 6, language: "english" })).toBe("10 minutes");
    expect(hoursText({ hours: 4, language: "english" })).toBe("4 hours");
  });
});
