import type { GameState, LevelFacts, Page } from "@/game/shapes";
import { diskPercent, isFull, percentOf, usedGb, wholeGb } from "@/game/rules/disk";

type Now = { readonly level: LevelFacts; readonly state: GameState };
export type ServerFile = { readonly path: string; readonly content: string; readonly sizeGb: number };

const DAY_MINUTES = 24 * 60;

type WhenAndState = { readonly level: Pick<LevelFacts, "startsAt">; readonly state: GameState };

function clockAt({ level, state }: WhenAndState, secondsAgo = 0): string {
  const [hours = 0, minutes = 0] = level.startsAt.split(":").map(Number);
  const total = hours * 60 + minutes + Math.floor((state.clock.elapsedSeconds - secondsAgo) / 60);
  const day = ((total % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return `${String(Math.floor(day / 60)).padStart(2, "0")}:${String(day % 60).padStart(2, "0")}`;
}

const LOG_TAIL = 4;

function errorLines(now: Now): string[] {
  const { level, state } = now;
  const isDown = ({ usedGb: used }: { readonly usedGb: number }) => used >= state.disk.sizeGb;
  const lastDown = isFull(state) ? state.clock.elapsedSeconds : state.diskReadings.findLast(isDown)?.elapsedSeconds;
  const wiped = state.scoreEvents.some((event) => event.kind === "evidence_lost");
  if (lastDown === undefined || (wiped && !isFull(state))) return [];
  const minutes = level.ordersStoppedMinutesBefore + Math.floor(lastDown / 60);
  const secondsAgo = (minute: number) => state.clock.elapsedSeconds - lastDown + (minutes - minute) * 60;
  return Array.from({ length: minutes + 1 }, (_, minute) =>
    `${clockAt(now, secondsAgo(minute))} ERROR could not save order: No space left on device`,
  );
}

function newestLogLines(now: Now): string[] {
  const { state } = now;
  const errors = errorLines(now);
  if (isFull(state)) return errors;
  const at = (minutesAgo: number) => clockAt(now, minutesAgo * 60);
  const saved = `${at(0)} INFO POST /orders 201 created`;
  if (!state.settings.debugLogging) return [...errors, ...Array.from({ length: LOG_TAIL }, () => saved)];
  const retry = state.part === 2 ? " retry=7" : "";
  return [
    ...errors,
    `${at(1)} INFO POST /orders 201 created`,
    `${at(0)} DEBUG POST /orders${retry} headers={"accept":"application/json"} body={"items":[{"id":81,"qty":2}]}`,
    `${at(0)} DEBUG response status=201 body={"order":"created","items":[{"id":81,"qty":2}]}`,
    saved,
  ];
}

export function logFiles(now: Now): ServerFile[] {
  const { level, state } = now;
  const perFile = level.logs.growthGbPerHour;
  const older = Math.max(0, Math.ceil(state.disk.logsGb / perFile) - 1);
  const old = Array.from({ length: older }, (_, index) => ({
    path: `${level.logs.folder}/app-${index + 1}h-ago.log`,
    content: `${clockAt(now, (index + 1) * 3600)} DEBUG POST /orders headers={"accept":"application/json"} body={"items":[]}\n`,
    sizeGb: perFile,
  }));
  const newest = {
    path: `${level.logs.folder}/app.log`,
    content: `${newestLogLines(now).join("\n")}\n`,
    sizeGb: state.disk.logsGb - older * perFile,
  };
  return [newest, ...old];
}

export function releasesPage({ level, state }: Now) {
  const undone = state.settings.releaseUndone;
  return {
    page: "releases",
    releases: [
      { ...level.releases.current, live: !undone },
      { ...level.releases.previous, live: undone },
    ],
  } satisfies Page;
}

const DROPS = [0, 0.4, 0.73, 1];

export function diskWhileClearing(before: Pick<GameState, "disk">, after: Pick<GameState, "disk">): readonly number[] {
  const [from, to] = [usedGb(before), usedGb(after)];
  return [...new Set(DROPS.map((share) => percentOf(from + (to - from) * share, after.disk.sizeGb)))];
}

export function graphsPage(now: WhenAndState) {
  const { state } = now;
  const { sizeGb } = state.disk;
  const past = state.diskReadings.slice(-24).map((reading) => ({
    time: clockAt(now, state.clock.elapsedSeconds - reading.elapsedSeconds),
    diskPercent: percentOf(reading.usedGb, sizeGb),
  }));
  const percent = diskPercent(state);
  return { page: "graphs", diskPercent: percent, points: [...past, { time: clockAt(now), diskPercent: percent }] } satisfies Page;
}

export function shopPage({ state }: Now) {
  const ordersWorking = !isFull(state);
  return { page: "shop", ordersWorking, message: ordersWorking ? "Order placed" : "Something went wrong" } satisfies Page;
}

export function serverFiles(now: Now): ServerFile[] {
  const { level, state } = now;
  const { line, lineWhenOff, file } = level.debugSetting;
  const history = releasesPage(now).releases.map((one) => `${one.live ? "*" : " "} ${one.name}  ${one.when}  ${one.note}\n`);
  return [
    ...logFiles(now),
    { path: file, content: `PORT=8080\n${state.settings.debugLogging ? line : lineWhenOff}\n`, sizeGb: 0 },
    { path: "/srv/shop/releases.txt", content: history.join(""), sizeGb: 0 },
  ];
}

export function folderSizes({ level, state }: Now): ReadonlyMap<string, number> {
  const { used, logs, other } = wholeGb(state);
  return new Map([["/", used], ["/srv", other], ["/srv/shop", other], ["/var", logs], ["/var/log", logs], [level.logs.folder, logs]]);
}
