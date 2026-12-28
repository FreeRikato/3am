import "server-only";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type Saved = { read(name: string): unknown; write(name: string, answer: unknown): void };

export const SHIPPED = "src/levels/voices";
const readFrom = (path: string): unknown => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null);

export const shippedLines: Saved = {
  read: (name) => readFrom(join(process.cwd(), SHIPPED, `${name}.json`)),
  write: () => undefined,
};

export const savedIn = (folder: string): Saved => ({
  read: (name) => readFrom(join(folder, `${name}.json`)) ?? shippedLines.read(name),
  write(name, answer) {
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, `${name}.json`), JSON.stringify(answer));
  },
});
