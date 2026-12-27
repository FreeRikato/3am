import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";

const savedSchema = z.object({ stamp: z.string(), games: z.array(z.looseObject({ player: z.string(), run: z.number() })) });
type SavedGames = z.infer<typeof savedSchema>["games"];
type ResultsInput = { readonly folder: string; readonly stamp: string; readonly resume: boolean };

export function codeStamp(): string {
  const git = (command: string) => execSync(`git ${command}`, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const changes = `${git("diff HEAD")}${git("ls-files --others --exclude-standard")}`;
  return `${git("rev-parse HEAD").trim()}${changes ? `+${createHash("sha256").update(changes).digest("hex").slice(0, 12)}` : ""}`;
}

export function openResults({ folder, stamp, resume }: ResultsInput) {
  const file = `${folder}/players.json`;
  mkdirSync(folder, { recursive: true });
  const write = (games: readonly unknown[]) => writeFileSync(file, `${JSON.stringify({ stamp, games }, null, 2)}\n`);
  let before: SavedGames = [];
  if (resume && existsSync(file)) {
    const saved = savedSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
    if (!saved.success || saved.data.stamp !== stamp) throw new Error(`${file} is from other code. Run without --resume to start again.`);
    before = saved.data.games;
  } else write([]);
  return { before, save: (games: readonly unknown[]) => write([...before, ...games]) };
}
