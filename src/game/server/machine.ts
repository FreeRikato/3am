import type { GameState, LevelFacts } from "@/game/shapes";

type Now = { readonly level: LevelFacts; readonly state: GameState };
type Args = readonly string[];
type Process = {
  readonly user: string;
  readonly pid: number;
  readonly parent: number;
  readonly tty: string;
  readonly stat: string;
  readonly cpuPercent: number;
  readonly memoryMb: number;
  readonly virtualMb: number;
  readonly command: string;
  readonly memoryPercent: number;
  readonly runningSeconds: number;
  readonly startedAt: Date;
};

const DAY_SECONDS = 24 * 3600;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const two = (value: number) => String(value).padStart(2, "0");

export function timeAt({ level, state }: Now, secondsAgo = 0): Date {
  const start = Date.parse(`${level.machine.date}T${level.startsAt}:00Z`);
  return new Date(start + (state.clock.elapsedSeconds - secondsAgo) * 1000);
}

const clockText = (time: Date): string => `${two(time.getUTCHours())}:${two(time.getUTCMinutes())}:${two(time.getUTCSeconds())}`;
const monthText = (time: Date): string => MONTHS[time.getUTCMonth()] ?? "";
const dayText = (time: Date): string => DAYS[time.getUTCDay()] ?? "";

export const isDateFormat = (format: string): boolean => /^\+([^%]|%[HMSTFRYmdabB%])*$/.test(format);

export function dateText(now: Now, format?: string): string {
  const time = timeAt(now);
  const day = two(time.getUTCDate());
  if (format === undefined) return `${dayText(time)} ${monthText(time)} ${day.replace(/^0/, " ")} ${clockText(time)} IST ${time.getUTCFullYear()}`;
  const parts: Record<string, string> = {
    H: two(time.getUTCHours()), M: two(time.getUTCMinutes()), S: two(time.getUTCSeconds()), T: clockText(time), R: clockText(time).slice(0, 5),
    F: time.toISOString().slice(0, 10), Y: String(time.getUTCFullYear()), m: two(time.getUTCMonth() + 1), d: day,
    a: dayText(time), b: monthText(time), B: time.toLocaleString("en", { month: "long", timeZone: "UTC" }), "%": "%",
  };
  return format.slice(1).replace(/%(.)/g, (whole, letter: string) => parts[letter] ?? whole);
}

export function uptimeText(now: Now): string {
  const { upMinutes, load } = now.level.machine;
  const minutes = upMinutes + Math.floor(now.state.clock.elapsedSeconds / 60);
  const hours = Math.floor(minutes / 60);
  const averages = load.map((one) => one.toFixed(2)).join(", ");
  return `${clockText(timeAt(now))} up ${Math.floor(hours / 24)} days, ${String(hours % 24).padStart(2)}:${two(minutes % 60)},  1 user,  load average: ${averages}`;
}

function processes(now: Now, running: string): Process[] {
  const { level, state } = now;
  const { memoryMb, upMinutes, user } = level.machine;
  const sinceBoot = upMinutes * 60 + state.clock.elapsedSeconds;
  const appSeconds = state.clock.elapsedSeconds - state.appStartedSeconds;
  const own = { user, pid: 6214 + state.turn, parent: 6120, tty: "pts/0", stat: "R+", cpuPercent: 0, memoryMb: 4, virtualMb: 10, command: running, startedSecondsAgo: 0 };
  const sessionSeconds = state.clock.elapsedSeconds + 120;
  const others = level.machine.processes.map(({ kind, ...one }) => {
    if (kind === "system") return { ...one, startedSecondsAgo: sinceBoot };
    if (kind === "session") return { ...one, startedSecondsAgo: sessionSeconds };
    const pid = state.appStartedSeconds < 0 ? one.pid : one.pid + 5100 + state.appStartedSeconds / 60;
    return { ...one, pid: Math.round(pid), startedSecondsAgo: appSeconds };
  });
  return [...others, own].map(({ startedSecondsAgo, ...one }) => ({
    ...one,
    memoryPercent: Math.round((one.memoryMb / memoryMb.total) * 1000) / 10,
    runningSeconds: (startedSecondsAgo * one.cpuPercent) / 100,
    startedAt: timeAt(now, startedSecondsAgo),
  }));
}

const shortName = ({ command }: Process): string => command.replace(/^-/, "").split(/[ :]/)[0]?.split("/").at(-1) ?? "";

type Column = { readonly header: string; readonly width: number; readonly isLeft?: boolean; readonly value: (one: Process, now: Now) => string };

function startText({ startedAt }: Process, now: Now): string {
  const isToday = timeAt(now).getTime() - startedAt.getTime() < DAY_SECONDS * 1000;
  return isToday ? clockText(startedAt).slice(0, 5) : `${monthText(startedAt)}${two(startedAt.getUTCDate())}`;
}

function longTime({ runningSeconds }: Process): string {
  const seconds = Math.floor(runningSeconds);
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

const shortTime = ({ runningSeconds }: Process): string => `${Math.floor(runningSeconds / 60)}:${two(Math.floor(runningSeconds) % 60)}`;

const user: Column = { header: "USER", width: 8, isLeft: true, value: (one) => one.user };
const pid: Column = { header: "PID", width: 7, value: (one) => String(one.pid) };
const parent: Column = { header: "PPID", width: 7, value: (one) => String(one.parent) };
const cpu: Column = { header: "%CPU", width: 4, value: (one) => one.cpuPercent.toFixed(1) };
const memory: Column = { header: "%MEM", width: 4, value: (one) => one.memoryPercent.toFixed(1) };
const virtual: Column = { header: "VSZ", width: 6, value: (one) => String(one.virtualMb * 1024) };
const resident: Column = { header: "RSS", width: 5, value: (one) => String(one.memoryMb * 1024) };
const tty: Column = { header: "TTY", width: 8, isLeft: true, value: (one) => one.tty };
const stat: Column = { header: "STAT", width: 4, isLeft: true, value: (one) => one.stat };
const start: Column = { header: "START", width: 5, value: startText };
const time: Column = { header: "TIME", width: 8, value: longTime };
const name: Column = { header: "CMD", width: 15, isLeft: true, value: shortName };
const whole: Column = { header: "CMD", width: 27, isLeft: true, value: (one) => one.command };

const NAMED_COLUMNS = new Map<string, Column>([
  ["user", user], ["pid", pid], ["ppid", parent], ["%cpu", cpu], ["pcpu", cpu], ["%mem", memory], ["pmem", memory], ["vsz", virtual], ["rss", resident],
  ["tty", { ...tty, header: "TT" }], ["stat", stat], ["time", time], ["start_time", start], ["cmd", whole],
  ["comm", { ...name, header: "COMMAND" }], ["args", { ...whole, header: "COMMAND" }], ["command", { ...whole, header: "COMMAND" }],
]);
const SHORT = [pid, tty, time, name];
const BSD = [pid, tty, stat, { ...time, width: 6, value: shortTime }, { ...whole, header: "COMMAND" }];
const BY_USER = [user, pid, cpu, memory, virtual, resident, tty, stat, start, { ...time, width: 6, value: shortTime }, { ...whole, header: "COMMAND" }];
const FULL = [{ ...user, header: "UID" }, pid, parent, { header: "C", width: 2, value: (one: Process) => String(Math.floor(one.cpuPercent)) }, { ...start, header: "STIME" }, tty, time, whole];

function table(columns: readonly Column[], rows: readonly Process[], now: Now): string {
  const line = (cells: readonly string[]) =>
    cells.map((cell, index) => (columns[index]?.isLeft ? cell.padEnd(columns[index].width) : cell.padStart(columns[index]?.width ?? 0))).join(" ").trimEnd();
  return `${[line(columns.map((column) => column.header)), ...rows.map((one) => line(columns.map((column) => column.value(one, now))))].join("\n")}\n`;
}

const SORTS = new Map<string, (one: Process) => number>([
  ["cpu", (one) => one.cpuPercent], ["mem", (one) => one.memoryMb], ["rss", (one) => one.memoryMb], ["res", (one) => one.memoryMb],
  ["vsz", (one) => one.virtualMb], ["virt", (one) => one.virtualMb], ["pid", (one) => one.pid], ["time", (one) => one.runningSeconds],
]);

type Sort = { readonly key: string; readonly biggestFirst: boolean };

function readSort(text = "", biggestFirst: boolean): Sort | null {
  const [, sign, name = ""] = /^([-+]?)[%p]?(\w+)\+?$/.exec(text.toLowerCase()) ?? [];
  const key = SORTS.has(name) ? name : `p${name}`;
  return SORTS.has(key) ? { key, biggestFirst: sign === "" ? biggestFirst : (sign === "+") === biggestFirst } : null;
}

function sorted(rows: readonly Process[], { key, biggestFirst }: Sort): Process[] {
  const by = SORTS.get(key) ?? (() => 0);
  return rows.toSorted((one, other) => (biggestFirst ? by(other) - by(one) : by(one) - by(other)));
}

type PsRequest = { readonly columns: readonly Column[]; readonly all: boolean; readonly sort: Sort };

export function readPs(args: Args): PsRequest | null {
  let request: PsRequest = { columns: SHORT, all: false, sort: { key: "pid", biggestFirst: false } };
  const rest = [...args];
  for (let arg = rest.shift(); arg !== undefined; arg = rest.shift()) {
    const [, flags, inline] = /^-([eAax]*)o(.*)$/.exec(arg) ?? [];
    if (flags !== undefined) {
      const columns = (inline || (rest.shift() ?? "")).split(",").map((one) => NAMED_COLUMNS.get(one.toLowerCase()));
      const known = columns.filter((column) => column !== undefined);
      if (known.length !== columns.length) return null;
      request = { ...request, columns: known, all: request.all || flags !== "" };
    } else if (arg.startsWith("--sort")) {
      const sort = readSort(arg === "--sort" ? rest.shift() : arg.slice("--sort=".length), false);
      if (!sort) return null;
      request = { ...request, sort };
    } else if (/^-?(?=[axwf]*u)[auxwf]{2,}$|^u$/.test(arg)) request = { ...request, columns: BY_USER, all: /[ax]/.test(arg) };
    else if (/^-?[axw]+$/.test(arg)) request = { ...request, columns: BSD, all: true };
    else if (/^-[eAfw]+$/.test(arg)) {
      request = { ...request, columns: arg.includes("f") ? FULL : request.columns, all: request.all || /[eA]/.test(arg) };
    } else return null;
  }
  return request;
}

export function psText(now: Now, args: Args): string {
  const { columns, all, sort } = readPs(args) ?? { columns: SHORT, all: false, sort: { key: "pid", biggestFirst: false } };
  const rows = processes(now, ["ps", ...args].join(" ")).filter((one) => all || one.tty === "pts/0");
  return table(columns, sorted(rows, sort), now);
}

export function readTop(args: Args): Sort | null {
  let sort: Sort = { key: "cpu", biggestFirst: true };
  const rest = [...args];
  for (let arg = rest.shift(); arg !== undefined; arg = rest.shift()) {
    const flags = /^-(?=.)[bcs]*(?:([ndwo])(.*))?$/.exec(arg);
    if (!flags) return null;
    const [, letter, inline] = flags;
    if (letter === undefined) continue;
    const value = inline || rest.shift();
    if (letter !== "o") {
      if (!/^\d+(\.\d+)?$/.test(value ?? "")) return null;
      continue;
    }
    const asked = readSort(value, true);
    if (!asked) return null;
    sort = asked;
  }
  return sort;
}

export function topText(now: Now, args: Args): string {
  const { memoryMb, cores } = now.level.machine;
  const rows = sorted(processes(now, "top"), readTop(args) ?? { key: "cpu", biggestFirst: true });
  const running = rows.filter((one) => one.stat.startsWith("R")).length;
  const busy = rows.reduce((sum, one) => sum + one.cpuPercent, 0) / cores;
  const [us, sy] = [busy * 0.8, busy * 0.2];
  const share = (value: number, label: string) => `${value.toFixed(1).padStart(5)} ${label}`;
  const cpuLine = [share(us, "us"), share(sy, "sy"), share(0, "ni"), share(100 - Number(us.toFixed(1)) - Number(sy.toFixed(1)), "id"), share(0, "wa"), share(0, "hi"), share(0, "si"), share(0, "st")];
  const mb = (value: number, label: string) => `${value.toFixed(1).padStart(8)} ${label}`;
  const used = memoryMb.total - memoryMb.available;
  const task = (one: Process) => {
    const [hundredths, minutes] = [Math.floor(one.runningSeconds * 100) % 6000, Math.floor(one.runningSeconds / 60)];
    const cpuTime = `${minutes}:${two(Math.floor(hundredths / 100))}.${two(hundredths % 100)}`;
    return [
      String(one.pid).padStart(7), one.user.padEnd(8), " 20", "  0", String(one.virtualMb * 1024).padStart(7), String(one.memoryMb * 1024).padStart(6),
      String(Math.round(one.memoryMb / 4) * 1024).padStart(6), one.stat.slice(0, 1), one.cpuPercent.toFixed(1).padStart(5), one.memoryPercent.toFixed(1).padStart(5),
      cpuTime.padStart(9), shortName(one),
    ].join(" ");
  };
  return `${[
    `top - ${uptimeText(now)}`,
    `Tasks: ${String(rows.length).padStart(3)} total, ${String(running).padStart(3)} running, ${String(rows.length - running).padStart(3)} sleeping,   0 stopped,   0 zombie`,
    `%Cpu(s):${cpuLine.join(",")}`,
    `MiB Mem : ${mb(memoryMb.total, "total")}, ${mb(memoryMb.free, "free")}, ${mb(used, "used")}, ${mb(memoryMb.cache, "buff/cache")}`,
    `MiB Swap: ${mb(0, "total")}, ${mb(0, "free")}, ${mb(0, "used")}. ${mb(memoryMb.available, "avail Mem")}`,
    "",
    "    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND",
    ...rows.map(task),
  ].join("\n")}\n`;
}

const FREE_UNITS: Record<string, number | "human"> = {
  "-b": 1024 * 1024, "--bytes": 1024 * 1024, "-k": 1024, "--kibi": 1024, "-m": 1, "--mebi": 1, "-g": 1 / 1024, "--gibi": 1 / 1024, "-h": "human", "--human": "human",
};

export const readFree = (args: Args): number | "human" | null => {
  if (args.length === 0) return 1024;
  const [flag = ""] = args;
  return args.length === 1 ? (FREE_UNITS[flag] ?? null) : null;
};

export function freeText({ level }: Now, args: Args): string {
  const { total, free, shared, cache, available } = level.machine.memoryMb;
  const unit = readFree(args) ?? 1024;
  const amount = (mb: number): string => {
    if (unit !== "human") return String(Math.floor(mb * unit));
    if (mb === 0) return "0B";
    return mb < 1000 ? `${mb}Mi` : `${(mb / 1024).toFixed(1)}Gi`;
  };
  const row = (label: string, values: readonly number[]) => label.padEnd(8) + values.map((value) => amount(value).padStart(12)).join("");
  const header = " ".repeat(8) + ["total", "used", "free", "shared", "buff/cache", "available"].map((one) => one.padStart(12)).join("");
  return `${[header, row("Mem:", [total, total - available, free, shared, cache, available]), row("Swap:", [0, 0, 0])].join("\n")}\n`;
}
