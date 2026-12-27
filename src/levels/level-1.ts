import { levelFactsSchema } from "@/game/shapes";

export const level1 = levelFactsSchema.parse({
  version: 1,
  id: "level-1",
  title: "The disk is full",
  cause: "Debug logging was left on after yesterday evening's release. It filled the server's disk with logs.",
  startsAt: "02:47",
  disk: { sizeGb: 200, logsGb: 180, otherGb: 20 },
  logs: { folder: "/var/log/shop", growthGbPerHour: 22.5, hoursWritten: 8, usualKeepHours: 4 },
  debugSetting: { file: "/etc/shop/shop.conf", line: "LOG_LEVEL=debug" },
  secondCallAfterMinutes: 47,
  clues: [
    { foundBy: "check_errors", fact: "Every error says: No space left on device." },
    { foundBy: "check_disk", fact: "The disk is full." },
    { foundBy: "find_big", fact: "The shop logs take up most of the disk." },
    { foundBy: "find_log_writer", fact: "The app logs every request in full, because debug logging is on." },
  ],
  waysToWin: [
    ["turn_off_debug", "delete_logs"],
    ["undo_release", "delete_logs"],
  ],
  riskyActions: ["delete_logs"],
  opening: {
    firstCall: [
      {
        who: "karthik",
        text: "Hey, sorry, were you sleeping? Nobody's able to place an order. Selvam and Divya are also here.",
      },
      { who: "divya", text: "Hi. Yeah, it's a lot of complaints." },
    ],
    secondCall: [{ who: "karthik", text: "Hey... you're not going to like this." }],
  },
});
