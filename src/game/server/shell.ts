import { Bash, defineCommand, type ExecResult } from "just-bash";
import type { GameState, LevelFacts } from "@/game/shapes";
import { diskPercent, isFull, wholeGb } from "@/game/rules/disk";
import { folderSizes, serverFiles } from "./files";
import { builtInCommands } from "./guard";

type Now = { readonly level: LevelFacts; readonly state: GameState };

const MAX_OUTPUT = 2000;
const MAX_MILLISECONDS = 1000;

const ok = (stdout: string): ExecResult => ({ stdout, stderr: "", exitCode: 0 });
const missing = (name: string, path: string): string => `${name}: cannot access '${path}': No such file or directory\n`;
const operands = (args: readonly string[]) => args.filter((arg, index) => !arg.startsWith("-") && args[index - 1] !== "-d");
const tidy = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") || "/" : path);
const sizeText = (sizeGb: number) => (sizeGb === 0 ? "4.0K" : `${Number(sizeGb.toFixed(1))}G`);

function serverCommands(now: Now) {
  const files = new Map(serverFiles(now).map((file) => [file.path, file.sizeGb]));
  const folders = folderSizes(now);
  const { size, used, free, logs } = wholeGb(now.state);

  const df = defineCommand("df", async () =>
    ok(`Filesystem      Size  Used Avail Use% Mounted on\n/dev/nvme0n1p1  ${size}G  ${used}G  ${free}G  ${diskPercent(now.state)}% /\n`),
  );

  const du = defineCommand("du", async (args, { fs, cwd }) => {
    const only = args.some((arg) => /^-[a-z]*s/.test(arg) || arg === "--max-depth=0");
    const paths = operands(args);
    const sized: string[] = [];
    for (const path of (paths.length > 0 ? paths : [cwd]).map(tidy)) {
      const inside = [...folders].filter(([folder]) => folder !== path && folder.startsWith(path === "/" ? "/" : `${path}/`));
      const own = folders.get(path) ?? files.get(path) ?? ((await fs.exists(fs.resolvePath(cwd, path))) ? 0 : null);
      if (own === null) sized.push(missing("du", path));
      else sized.push(...[...(only ? [] : inside), [path, own] as const].map(([name, gb]) => `${folders.has(name) ? `${gb}G` : sizeText(gb)}\t${name}\n`));
    }
    return ok(sized.join(""));
  });

  const ls = defineCommand("ls", async (args, { fs, cwd }) => {
    const long = args.some((arg) => /^-[a-zA-Z]*l/.test(arg));
    const paths = operands(args);
    const show = (path: string, name: string) => (long ? `${sizeText(folders.get(path) ?? files.get(path) ?? 0).padStart(6)}  ${name}\n` : `${name}\n`);
    let listed = "";
    for (const path of paths.length > 0 ? paths : [cwd]) {
      const full = tidy(fs.resolvePath(cwd, path));
      if (!(await fs.exists(full))) listed += missing("ls", path);
      else if (!(await fs.stat(full)).isDirectory) listed += show(full, path);
      else {
        if (long) listed += `total ${folders.has(full) ? `${folders.get(full)}G` : "4.0K"}\n`;
        for (const name of await fs.readdir(full)) listed += show(`${full === "/" ? "" : full}/${name}`, name);
      }
    }
    return ok(listed);
  });

  const systemctl = defineCommand("systemctl", async () =>
    ok(`shop.service - Online shop\n  Active: active (running)\n  Orders: ${isFull(now.state) ? "failing" : "working"}\n  Logs: ${logs}G\n`),
  );
  return [df, du, ls, systemctl];
}

export async function runInShell(now: Now, command: string): Promise<string> {
  const shell = new Bash({
    cwd: "/srv/shop",
    files: Object.fromEntries(serverFiles(now).map(({ path, content }) => [path, content])),
    commands: [...builtInCommands],
    customCommands: serverCommands(now),
    executionLimitProfile: "hardened",
    executionLimits: { maxExecutionTimeMs: MAX_MILLISECONDS },
  });
  const { stdout, stderr } = await shell.exec(command);
  return `${stdout}${stderr}`.trimEnd().slice(0, MAX_OUTPUT);
}
