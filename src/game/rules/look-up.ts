import type { LineId } from "@/game/shapes";
import type { Blanks } from "./facts";

type Answer = { readonly id: LineId; readonly blanks?: Blanks };
type Sized = { readonly path: string; readonly bytes: number };

const BYTES = { K: 1024, M: 1024 ** 2, G: 1024 ** 3 } as const;
const isUnit = (unit: string): unit is keyof typeof BYTES => unit in BYTES;
const LONGEST_QUOTE = 80;
const NEARLY_THE_SAME_GB = 0.05;

const lastPart = (path: string): string => path.split("/").at(-1) || path;
const isFile = ({ path }: Sized): boolean => lastPart(path).includes(".");
const shown = (one: Sized): string => (isFile(one) ? lastPart(one.path) : one.path);
const inGb = ({ bytes }: Sized): number => bytes / BYTES.G;

function sizesIn(command: string, output: string): Sized[] {
  const countsBytes = /\bwc\b[^|]* -c\b|^stat\b/.test(command);
  const stat = [...output.matchAll(/File: (\S+)\s+Size: (\d+)/g)].map(([, path = "", bytes]) => ({ path, bytes: Number(bytes) }));
  if (stat.length > 0) return stat;
  return output.split("\n").flatMap((line): Sized[] => {
    const [, amount, unit = "", path = ""] = /^\s*([\d.]+)([KMG])\s+(\S+)$/.exec(line) ?? [];
    if (isUnit(unit)) return [{ path, bytes: Number(amount) * BYTES[unit] }];
    const [, before = "", after = ""] = (countsBytes && /^\s*(\S+) (\S+)$/.exec(line)) || [];
    if (/^\d+$/.test(before) && after !== "total") return [{ path: after, bytes: Number(before) }];
    return /^\d+$/.test(after) ? [{ path: before, bytes: Number(after) }] : [];
  });
}

function aboutNames(paths: readonly string[]): Answer {
  const name = lastPart(paths[0] ?? "");
  return paths.length === 1 ? { id: "look_up_one", blanks: { name } } : { id: "look_up_list", blanks: { count: paths.length, name } };
}

function aboutSizes(command: string, all: readonly Sized[]): Answer {
  const files = all.filter(isFile);
  const sizes = files.length > 0 ? files : all;
  const [biggest, ...others] = sizes.toSorted((one, other) => other.bytes - one.bytes);
  if (!biggest) return { id: "look_up_nothing" };
  const gb = Number(inGb(biggest).toFixed(1));
  const name = shown(biggest);
  if (gb === 0) {
    const isExact = others.length === 0 && /^(wc|stat)\b/.test(command);
    return isExact ? { id: "look_up_bytes", blanks: { name, count: biggest.bytes } } : aboutNames(sizes.map((one) => one.path));
  }
  if (others.length === 0) return { id: "look_up_size", blanks: { name, gb } };
  const blanks = { name, gb, count: sizes.length };
  if (files.length === 0) return { id: "look_up_folder_sizes", blanks };
  return { id: others.every((one) => inGb(biggest) - inGb(one) < NEARLY_THE_SAME_GB) ? "look_up_sizes_same" : "look_up_sizes", blanks };
}

function quote(line: string): string {
  const said = line.replace(/^\*/, "").trim().replace(/\s+/g, " ").replaceAll('"', "'");
  return said.length > LONGEST_QUOTE ? `${said.slice(0, LONGEST_QUOTE)}...` : said;
}

export function answerFromScreen(command: string, output: string): Answer {
  const lines = output.split("\n").filter((line) => line.trim() !== "");
  const [first = ""] = lines;
  const [, count] = /^\s*(\d+)(?: \S+)?$/.exec(output) ?? [];
  const [, level] = /LOG_LEVEL=(\w+)/.exec(output) ?? [];
  const [, days] = /\bup (\d+) days/.exec(output) ?? [];
  const [, service] = /^(\w+)\.service\n +Active: active/.exec(output) ?? [];
  const sizes = sizesIn(command, output);
  if (sizes.length > 0) return aboutSizes(command, sizes);
  if (count !== undefined && (/\bwc\b/.test(command) || count === output)) return { id: "look_up_count", blanks: { count: Number(count) } };
  if (/%CPU|%Cpu/.test(output)) return { id: "look_up_health" };
  if (/^Mem:/m.test(output)) return { id: "look_up_memory" };
  if (days !== undefined) return { id: "look_up_load", blanks: { count: Number(days) } };
  if (/^ps\b/.test(command) && output.includes("node")) return { id: "look_up_app" };
  if (/Orders: \w+/.test(output)) return { id: output.includes("Orders: working") ? "look_up_app_up" : "look_up_app_down" };
  if (service !== undefined) return { id: "look_up_service", blanks: { name: service } };
  if (level !== undefined) return { id: "look_up_config", blanks: { name: level } };
  if (lines.every((line) => line.includes("No space left on device"))) return { id: "errors_full" };
  if (/ DEBUG /.test(output)) return { id: "look_up_debug" };
  if (/^(ls|find)\b/.test(command) && lines.every((line) => !/\s/.test(line))) return aboutNames(lines);
  if (lines.length === 1) return { id: "look_up_says", blanks: { name: quote(first) } };
  return { id: "look_up_lines", blanks: { count: lines.length, name: quote(lines.at(-1) ?? "") } };
}
