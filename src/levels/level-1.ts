import { levelFactsSchema } from "@/game/shapes";
import { level1Lines } from "./level-1-lines";
import { level1Notes } from "./level-1-notes";
import { level1Team } from "./level-1-team";
import { inEveryLanguage } from "./words";

export const level1 = levelFactsSchema.parse({
  version: 3,
  id: "level-1",
  title: "The disk is full",
  cause: "Debug logging was left on after yesterday evening's release. It filled the server's disk with logs.",
  startsAt: "02:47",
  minutesPerTurn: 2,
  ordersStoppedMinutesBefore: 20,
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
  machine: {
    hostname: "shop-1",
    user: "selvam",
    date: "2026-03-12",
    upMinutes: 60_023,
    cores: 4,
    load: [0.42, 0.38, 0.35],
    memoryMb: { total: 7941, free: 1612, shared: 42, cache: 4217, available: 5731 },
    processes: [
      { kind: "system", user: "root", pid: 1, parent: 0, tty: "?", stat: "Ss", cpuPercent: 0, memoryMb: 12, virtualMb: 165, command: "/sbin/init" },
      { kind: "system", user: "root", pid: 412, parent: 1, tty: "?", stat: "Ss", cpuPercent: 0.1, memoryMb: 38, virtualMb: 74, command: "/usr/lib/systemd/systemd-journald" },
      { kind: "system", user: "root", pid: 803, parent: 1, tty: "?", stat: "Ss", cpuPercent: 0, memoryMb: 9, virtualMb: 15, command: "sshd: /usr/sbin/sshd -D" },
      { kind: "system", user: "postgres", pid: 871, parent: 1, tty: "?", stat: "Ss", cpuPercent: 1.2, memoryMb: 640, virtualMb: 2210, command: "/usr/lib/postgresql/16/bin/postgres" },
      { kind: "app", user: "shop", pid: 1184, parent: 1, tty: "?", stat: "Ssl", cpuPercent: 6.5, memoryMb: 412, virtualMb: 1098, command: "node server.js" },
      { kind: "session", user: "selvam", pid: 6120, parent: 803, tty: "pts/0", stat: "Ss", cpuPercent: 0, memoryMb: 6, virtualMb: 10, command: "-bash" },
    ],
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
  lines: inEveryLanguage(level1Lines),
  team: level1Team,
  notes: level1Notes,
  report: {
    didWell: {
      found_first: "You found the cause before you changed anything.",
      first_call_fix: "You fixed the cause in the first call, so the phone never rang again.",
      error_first: "You asked for the exact error first.",
      looked_first: "You looked before you touched anything.",
      kept_logs: "You kept some logs, so you can still see what happened.",
      orders_back: "You got orders coming in again.",
      picked_up: "You picked up the phone in the middle of the night.",
    },
    missed: {
      hung_up_while_down: { text: "You hung up while nobody could order.", nextTime: "Stay on the call until orders come in again." },
      evidence_lost: { text: "You deleted every log, so nobody can see what happened.", nextTime: "Keep the last few hours of logs." },
      cleared_blind: { text: "You cleared the space before you found out what kept filling it.", nextTime: "Ask what is writing so much before you clear the space." },
      left_it_on: { text: "You saw the cause and left it on, so the phone rang again.", nextTime: "Turn off the cause before you end the call." },
      hung_up_early: { text: "You hung up with the cause still there.", nextTime: "Turn off the cause before you hang up." },
      changed_first: { text: "You changed things before you looked at anything.", nextTime: "Look at the errors first." },
      never_asked: { text: "You never found out what changed.", nextTime: "Ask what changed before it broke. It is often the last release." },
      nothing: { text: "Nothing that mattered.", nextTime: "Set an alert at 80 percent, and delete old logs automatically." },
    },
  },
});
