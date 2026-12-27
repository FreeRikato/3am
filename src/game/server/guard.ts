import { parse, serialize, type SimpleCommandNode, type WordNode } from "just-bash";

type ArgsRule = (args: readonly string[]) => boolean;

const flagsOnly = (allowed: RegExp): ArgsRule => (args) => args.every((arg) => !arg.startsWith("-") || allowed.test(arg));
const anyArgs: ArgsRule = () => true;
const FIND_TESTS = new Set(["-name", "-iname", "-path", "-type", "-maxdepth", "-mindepth", "-print"]);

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
  ["wc", (args) => args.every((arg) => !arg.startsWith("-") || arg === "-l")],
  ["sort", flagsOnly(/^-[bfhnrukV0-9.,]+$/)],
  ["uniq", (args) => args.every((arg) => /^-[cdiu]+$/.test(arg))],
  ["find", (args) => args.every((arg) => !arg.startsWith("-") || FIND_TESTS.has(arg))],
  ["systemctl", (args) => args[0] === "status" && args.length <= 2],
]);

export const builtInCommands = ["cat", "head", "tail", "grep", "cut", "pwd", "wc", "sort", "uniq", "find"] as const;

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
  const isFollow = (index: number) => command === "tail" && /^(-[fF]|--follow)$/.test(plainArgs[index] ?? "");
  return { ...node, name, args: args.filter((_, index) => !isFollow(index)) };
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
