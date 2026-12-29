import { execFile } from "node:child_process";
import { writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { GAME, type Span, type Take, type Tape } from "./take";

export const FILM = { width: 1920, height: 1080 } as const;
const FPS = 30;
const RATE = 48_000;
const ENCODER = process.platform === "darwin" ? ["h264_videotoolbox", "-b:v", "10M", "-allow_sw", "1"] : ["libx264", "-preset", "veryfast", "-crf", "18"];
const VIDEO = ["-c:v", ...ENCODER, "-pix_fmt", "yuv420p", "-r", String(FPS)] as const;
const SOUND = ["-c:a", "pcm_s16le", "-ar", String(RATE), "-ac", "2"] as const;

const run = promisify(execFile);
const ffmpeg = (args: readonly string[]) => run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-nostdin", "-y", ...args]);
const wholeFrames = (seconds: number) => Math.round(seconds * FPS) / FPS;

async function lengthOf(sound: string): Promise<number> {
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", sound]);
  return Number(stdout);
}

function tapeSecondsAt({ clock, startsAt }: Tape, epoch: number): number {
  const nearest = clock.reduce((best, pair) => (Math.abs(pair[1] - epoch) < Math.abs(best[1] - epoch) ? pair : best), clock[0] ?? [0, epoch]);
  return nearest[0] + (epoch - nearest[1]) - startsAt;
}

function soundOf(tape: Tape, from: number, seconds: number): { readonly input: readonly string[]; readonly filter: string } {
  const start = tapeSecondsAt(tape, from);
  const late = Math.max(0, -start);
  const filter = `atrim=start=${Math.max(0, start).toFixed(4)},asetpts=PTS-STARTPTS,aresample=${RATE},adelay=${Math.round(late * 1000)}:all=1,apad,atrim=end=${seconds.toFixed(4)}`;
  return { input: ["-f", "s16le", "-ar", String(tape.sampleRate), "-ac", "1", "-i", tape.file], filter };
}

type ClipOptions = { readonly take: Take; readonly span: Span; readonly band: string; readonly voiceOver: string | null; readonly file: string };

export async function cutClip({ take, span: { from, to }, band, voiceOver, file }: ClipOptions): Promise<number> {
  const seconds = wholeFrames(voiceOver ? Math.max(to - from, (await lengthOf(voiceOver)) + 0.5) : to - from);
  const before = take.frames.findLastIndex(({ at }) => at <= from);
  const shown = take.frames.slice(Math.max(0, before)).filter(({ at }) => at < from + seconds);
  const last = shown.at(-1);
  if (!last) throw new Error(`No frames for ${file}`);
  const list = shown.map((frame, index) => {
    const start = Math.max(frame.at, from);
    const end = shown[index + 1]?.at ?? from + seconds;
    return `file '${frame.file}'\nduration ${Math.max(0.001, end - start).toFixed(4)}`;
  });
  writeFileSync(`${file}.txt`, `${list.join("\n")}\nfile '${last.file}'\n`);
  const spoken = { input: ["-i", voiceOver ?? ""], filter: `aresample=${RATE},adelay=200:all=1,apad,atrim=end=${seconds.toFixed(4)}` };
  const sounds = voiceOver ? [spoken] : take.tapes.filter(({ clock }) => clock.length > 0).map((tape) => soundOf(tape, from, seconds));
  const filters = [
    `[0:v]fps=${FPS},scale=${GAME.width}:${GAME.height}:flags=lanczos,pad=${FILM.width}:${FILM.height}:0:0:black,tpad=stop_mode=clone:stop_duration=12[game]`,
    `[game][1:v]overlay=0:${GAME.height}:shortest=0,setsar=1[picture]`,
    ...sounds.map(({ filter }, index) => `[${index + 2}:a]${filter}[a${index}]`),
    `${sounds.map((_, index) => `[a${index}]`).join("")}amix=inputs=${sounds.length}:normalize=0:duration=longest,afade=t=in:d=0.03,afade=t=out:st=${(seconds - 0.05).toFixed(4)}:d=0.05[sound]`,
  ];
  await ffmpeg([
    "-f", "concat", "-safe", "0", "-i", `${file}.txt`,
    "-loop", "1", "-framerate", String(FPS), "-i", band,
    ...sounds.flatMap(({ input }) => input),
    "-filter_complex", filters.join(";"),
    "-map", "[picture]", "-map", "[sound]", "-t", seconds.toFixed(4), ...VIDEO, ...SOUND, file,
  ]);
  return seconds;
}

type CardOptions = { readonly picture: string; readonly voice: string; readonly quietBefore: number; readonly quietAfter: number; readonly file: string };

export async function cutCard({ picture, voice, quietBefore, quietAfter, file }: CardOptions): Promise<number> {
  const seconds = wholeFrames(quietBefore + (await lengthOf(voice)) + quietAfter);
  await ffmpeg([
    "-loop", "1", "-framerate", String(FPS), "-i", picture, "-i", voice,
    "-filter_complex", `[0:v]scale=${FILM.width}:${FILM.height},setsar=1,fade=t=in:d=0.4[picture];[1:a]aresample=${RATE},adelay=${quietBefore * 1000}:all=1,apad[sound]`,
    "-map", "[picture]", "-map", "[sound]", "-t", seconds.toFixed(4), ...VIDEO, ...SOUND, file,
  ]);
  return seconds;
}

type JoinOptions = { readonly clips: readonly string[]; readonly list: string; readonly film: string };

export async function joinClips({ clips, list, film }: JoinOptions) {
  writeFileSync(list, clips.map((clip) => `file '${clip}'\n`).join(""));
  await ffmpeg([
    "-f", "concat", "-safe", "0", "-i", list,
    "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p", "-af", `loudnorm=I=-16:TP=-1.5:LRA=11,aresample=${RATE}`, "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", film,
  ]);
}
