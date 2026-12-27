import { Bash, decodeBytesToUtf8, defineCommand, type ExecResult } from "just-bash";
import type { GameState, LevelFacts } from "@/game/shapes";
import { diskPercent, isFull, wholeGb } from "@/game/rules/disk";
import { folderSizes, serverFiles } from "./files";
import { builtInCommands, statPaths } from "./guard";
import { dateText, freeText, psText, topText, uptimeText } from "./machine";

type Now = { readonly level: LevelFacts; readonly state: GameState };

const MAX_OUTPUT = 2000;
const MAX_MILLISECONDS = 1000;

const ok = (stdout: string): ExecResult => ({ stdout, stderr: "", exitCode: 0 });
const missing = (name: string, path: string): string => `${name}: cannot access '${path}': No such file or directory\n`;
const operands = (args: readonly string[]) => args.filter((arg, index) => !arg.startsWith("-") && args[index - 1] !== "-d");
const tidy = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") || "/" : path);
const BYTES_PER_GB = 1024 ** 3;
const sizeText = (sizeGb: number) => (sizeGb === 0 ? "4.0K" : `${Number(sizeGb.toFixed(1))}G`);

function serverCommands(now: Now) {
  const files = new Map(serverFiles(now).map((file) => [file.path, file.sizeGb]));
  const bytesOf = (path: string, content: string) => Math.round((files.get(path) ?? 0) * BYTES_PER_GB) || Buffer.byteLength(content);
  const folders = folderSizes(now);
  const { size, used, free, logs } = wholeGb(now.state);

  const df = defineCommand("df", async () =>
    ok(`Filesystem      Size  Used Avail Use% Mounted on\n/dev/nvme0n1p1  ${size}G  ${used}G  ${free}G  ${diskPercent(now.state)}% /\n`),
  );

  const du = defineCommand("du", async (args, { fs, cwd }) => {
    const only = args.some((arg) => /^-[a-z]*s/.test(arg) || arg === "--max-depth=0");
    const each = args.some((arg) => /^-[a-z]*a/.test(arg));
    const known = each ? new Map([...files, ...folders]) : folders;
    const paths = operands(args);
    const sized: string[] = [];
    for (const path of (paths.length > 0 ? paths : [cwd]).map(tidy)) {
      const inside = [...known].filter(([folder]) => folder !== path && folder.startsWith(path === "/" ? "/" : `${path}/`));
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

  const systemctl = defineCommand("systemctl", async ([, service = "shop"]) => {
    const name = service.replace(/\.service$/, "");
    if (name === "shop") return ok(`shop.service - Online shop\n  Active: active (running)\n  Orders: ${isFull(now.state) ? "failing" : "working"}\n  Logs: ${logs}G\n`);
    const isRunning = now.level.machine.processes.some(({ kind, command }) => kind === "system" && command.includes(name));
    return ok(isRunning ? `${name}.service\n  Active: active (running)\n` : `Unit ${name}.service could not be found.\n`);
  });

  const wc = defineCommand("wc", async (args, { fs, cwd, stdin }) => {
    const only = args.filter((arg) => arg.startsWith("-"));
    const paths = operands(args);
    const count = (text: string, bytes: number) => {
      const all = { "-l": text.split("\n").length - 1, "-w": text.split(/\s+/).filter(Boolean).length, "-c": bytes };
      return Object.entries(all).filter(([flag]) => only.length === 0 || only.includes(flag)).map(([, value]) => value);
    };
    const show = (counts: readonly number[], name = "") => `${counts.map((one) => String(one).padStart(counts.length > 1 ? 7 : 0)).join(" ")}${name && ` ${name}`}\n`;
    const piped = decodeBytesToUtf8(stdin);
    if (paths.length === 0) return ok(show(count(piped, Buffer.byteLength(piped))));
    const counted: number[][] = [];
    let listed = "";
    for (const path of paths) {
      const full = fs.resolvePath(cwd, path);
      if (!(await fs.exists(full)) || (await fs.stat(full)).isDirectory) {
        listed += missing("wc", path);
        continue;
      }
      const text = await fs.readFile(full);
      const counts = count(text, bytesOf(full, text));
      counted.push(counts);
      listed += show(counts, path);
    }
    const total = counted[0]?.map((_, index) => counted.reduce((sum, counts) => sum + (counts[index] ?? 0), 0)) ?? [];
    return ok(paths.length > 1 ? listed + show(total, "total") : listed);
  });

  const stat = defineCommand("stat", async (args, { fs, cwd }) => {
    const { format, paths } = statPaths(args) ?? { paths: [] };
    let listed = "";
    for (const path of paths) {
      const full = tidy(fs.resolvePath(cwd, path));
      if (!(await fs.exists(full))) {
        listed += missing("stat", path);
        continue;
      }
      const { isDirectory } = await fs.stat(full);
      const size = isDirectory ? 4096 : bytesOf(full, await fs.readFile(full));
      if (format !== undefined) listed += `${format.replaceAll("%n", path).replaceAll("%s", String(size))}\n`;
      else {
        listed += `  File: ${path}\n  Size: ${String(size).padEnd(10)}\tBlocks: ${String(Math.ceil(size / 4096) * 8).padEnd(10)} IO Block: 4096   ${isDirectory ? "directory" : "regular file"}\n`;
        listed += `Access: ${isDirectory ? "(0755/drwxr-xr-x)" : "(0644/-rw-r--r--)"}  Uid: ( 1001/    shop)   Gid: ( 1001/    shop)\n`;
      }
    }
    return ok(listed);
  });

  const { hostname, user, cores } = now.level.machine;
  const says = (name: string, text: (args: readonly string[]) => string) => defineCommand(name, async (args) => ok(text(args)));
  return [
    df, du, ls, systemctl, wc, stat,
    says("ps", (args) => psText(now, args)),
    says("top", (args) => topText(now, args)),
    says("free", (args) => freeText(now, args)),
    says("uptime", () => ` ${uptimeText(now)}\n`),
    says("date", ([format]) => `${dateText(now, format)}\n`),
    says("whoami", () => `${user}\n`),
    says("hostname", () => `${hostname}\n`),
    says("id", () => `uid=1000(${user}) gid=1000(${user}) groups=1000(${user}),27(sudo)\n`),
    says("nproc", () => `${cores}\n`),
    says("uname", (args) => (args.length === 0 ? "Linux\n" : `Linux ${hostname} 6.8.0-49-generic #49-Ubuntu SMP x86_64 GNU/Linux\n`)),
  ];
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
