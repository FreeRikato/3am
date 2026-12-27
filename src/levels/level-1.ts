import { levelFactsSchema } from "@/game/shapes";
import { level1Lines } from "./level-1-lines";

export const level1 = levelFactsSchema.parse({
  version: 2,
  id: "level-1",
  title: "The disk is full",
  cause: "Debug logging was left on after yesterday evening's release. It filled the server's disk with logs.",
  startsAt: "02:47",
  minutesPerTurn: 2,
  ordersPerMinute: 5,
  scoredMinutes: 120,
  disk: { sizeGb: 200, logsGb: 180, otherGb: 20 },
  logs: { folder: "/var/log/shop", growthGbPerHour: 22.5, hoursWritten: 8, usualKeepHours: 4 },
  debugSetting: { file: "/etc/shop/shop.conf", line: "LOG_LEVEL=debug", lineWhenOff: "LOG_LEVEL=info" },
  releases: {
    current: {
      name: "v42",
      when: "yesterday, 6:47 PM",
      note: "New checkout button. Debug logging on, to check something.",
    },
    previous: { name: "v41", when: "last week", note: "Faster search." },
  },
  secondCall: { afterMinutes: 47, ringsEarlyAtPercent: 90, growthGbPerMinute: 3 },
  clues: [
    { foundBy: "check_errors", line: "errors_full" },
    { foundBy: "check_disk", line: "disk_full" },
    { foundBy: "find_big", line: "biggest" },
    { foundBy: "find_log_writer", line: "writer_debug" },
    { foundBy: "open_page", line: "page_releases" },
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
    secondCall: [
      { who: "karthik", text: "Hey... you're not going to like this." },
      { who: "divya", text: "Everyone's app is retrying the orders that failed earlier." },
    ],
  },
  lines: level1Lines,
});
