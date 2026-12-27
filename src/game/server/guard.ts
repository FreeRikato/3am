import { parse, serialize, type SimpleCommandNode, type WordNode } from "just-bash";
import { isDateFormat, readFree, readPs, readTop } from "./machine";

type ArgsRule = (args: readonly string[]) => boolean;

const flagsOnly = (allowed: RegExp): ArgsRule => (args) => args.every((arg) => !arg.startsWith("-") || allowed.test(arg));
const anyArgs: ArgsRule = () => true;
const noArgs: ArgsRule = (args) => args.length === 0;
const FIND_TESTS = new Set(["-name", "-iname", "-path", "-type", "-maxdepth", "-mindepth", "-print"]);

export function statPaths(args: readonly string[]): { readonly format?: string; readonly paths: readonly string[] } | null {
  const [first = "", second = ""] = args;
  const isLong = first.startsWith("--format=");
  const format = first === "-c" ? second : isLong ? first.slice("--format=".length) : undefined;
  const paths = args.slice(first === "-c" ? 2 : isLong ? 1 : 0);
  const isKnown = format === undefined || /^([^%\\]|%[ns])+$/.test(format);
  return isKnown && paths.length > 0 && !paths.some((path) => path.startsWith("-")) ? { format, paths } : null;
}

const readOnlyCommands = new Map<string, ArgsRule>([
  ["cat", anyArgs],
  ["head", anyArgs],
  ["tail", anyArgs],
  ["grep", anyArgs],
  ["cut", anyArgs],
  ["pwd", anyArgs],
  ["df", anyArgs],
  ["du", anyArgs],
  ["ls", anyArgs],
  ["wc", (args) => args.every((arg) => !arg.startsWith("-") || /^-[lwc]$/.test(arg))],
  ["sort", flagsOnly(/^-[bfhnrukV0-9.,]+$/)],
  ["uniq", (args) => args.every((arg) => /^-[cdiu]+$/.test(arg))],
  ["find", (args) => args.every((arg) => !arg.startsWith("-") || FIND_TESTS.has(arg))],
  ["echo", anyArgs],
  ["ps", (args) => readPs(args) !== null],
  ["top", (args) => readTop(args) !== null],
  ["free", (args) => readFree(args) !== null],
  ["uptime", (args) => args.every((arg) => /^(-[ps]|--pretty|--since)$/.test(arg))],
  ["date", (args) => args.length === 0 || (args.length === 1 && isDateFormat(args[0] ?? ""))],
  ["stat", (args) => statPaths(args) !== null],
  ["uname", (args) => args.every((arg) => arg === "-a")],
  ["whoami", noArgs],
  ["hostname", noArgs],
  ["id", noArgs],
  ["nproc", noArgs],
  ["systemctl", (args) => args[0] === "status" && args.length <= 2],
]);

export const builtInCommands = ["cat", "head", "tail", "grep", "cut", "pwd", "sort", "uniq", "find", "echo"] as const;
const DROPPED = new Map([["tail", /^(-[fF]|--follow)$/], ["uptime", /./]]);

function plainText({ parts }: Pick<WordNode, "parts">): string | null {
  const texts = parts.map((part) => {
    if (part.type === "Literal" || part.type === "SingleQuoted" || part.type === "Escaped") return part.value;
    if (part.type === "Glob") return part.pattern;
    return part.type === "DoubleQuoted" ? plainText(part) : null;
  });
  return texts.includes(null) ? null : texts.join("");
}

function safeCommand(node: SimpleCommandNode): SimpleCommandNode | null {
  if (node.assignments.length > 0 || node.redirections.length > 0 || !node.name) return null;
  const words = [node.name, ...node.args];
  if (plainText(node.name) === "sudo") words.shift();
  const [name, ...args] = words;
  const texts = words.map(plainText);
  if (!name || texts.includes(null)) return null;
  const [command = "", ...plainArgs] = texts.map((text) => text ?? "");
  if (!readOnlyCommands.get(command)?.(plainArgs)) return null;
  const isDropped = (index: number) => DROPPED.get(command)?.test(plainArgs[index] ?? "") === true;
  return { ...node, name, args: args.filter((_, index) => !isDropped(index)) };
}

export function readOnlyVersion(command: string): string | null {
  try {
    const script = parse(command);
    const [statement, ...moreStatements] = script.statements;
    const [pipeline, ...morePipelines] = statement?.pipelines ?? [];
    if (!statement || !pipeline || moreStatements.length > 0 || morePipelines.length > 0) return null;
    if (statement.background || statement.deferredError || pipeline.negated || pipeline.timed) return null;
    const commands = pipeline.commands.map((node) => (node.type === "SimpleCommand" ? safeCommand(node) : null));
    const safe = commands.filter((node) => node !== null);
    if (safe.length !== commands.length) return null;
    return serialize({ ...script, statements: [{ ...statement, pipelines: [{ ...pipeline, commands: safe }] }] });
  } catch {
    return null;
  }
}
