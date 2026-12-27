import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Sound, SpokenLanguage } from "@/game/shapes";

export async function readNote(spokenIn: SpokenLanguage): Promise<Sound> {
  const audio = await readFile(join(process.cwd(), "src/levels/notes", `${spokenIn}.mp3`));
  return { audio: audio.toString("base64"), mimeType: "audio/mpeg" };
}
