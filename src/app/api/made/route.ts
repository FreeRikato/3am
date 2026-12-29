import { randomInt } from "node:crypto";
import { z } from "zod";
import { openOnline } from "@/game/online";
import { RUPEES_TO_START } from "@/game/online/limits";
import { isLocal, openLocal } from "@/game/online/local";
import { createMadeShelf } from "@/game/online/made";
import { visitOf } from "@/game/online/visitor";
import { createSarvam, SarvamProblem } from "@/game/sarvam/client";
import { openPurse } from "@/game/sarvam/purse";
import { LONGEST_OUTAGE, SHORTEST_OUTAGE, type MadeAnswer } from "@/game/shapes/made";
import { MAIN_LANGUAGES } from "@/game/shapes/talk";
import { createLevelMaker } from "@/game/stories/maker";
import { pretendMaker } from "@/game/stories/maker-pretend";

export const maxDuration = 60;
const LONGEST_WAIT_MS = 40_000;

const requestSchema = z.strictObject({
  language: z.enum(MAIN_LANGUAGES),
  outage: z.string().trim().min(SHORTEST_OUTAGE).max(LONGEST_OUTAGE).optional(),
});

const online = openOnline(process.env);
const shelf = online?.made ?? createMadeShelf(openLocal());

function openMaker() {
  if (process.env.PRETEND_SARVAM === "1") return pretendMaker;
  const key = process.env.SARVAM_API_KEY;
  if (!key) return null;
  return createLevelMaker({
    sarvam: createSarvam({ key, purse: online?.purse ?? openPurse(), baseUrl: process.env.SARVAM_BASE_URL, onFailure: (what) => console.warn(`Sarvam ${what}`) }),
  });
}

const maker = openMaker();

const NOT_MADE = "We could not make a level this time, so this is one of ours.";
const NO_KEY = "There is no Sarvam key on this machine, so nothing can be made. This is one of ours.";
const USED = "You already made your one level for today. You can make another after midnight, India time.";
const DAY_OVER = "Today’s money for making levels is used up. Try again after midnight, India time.";

const oneOfOurs = (note: string): MadeAnswer => ({ levelId: randomInt(2) === 0 ? "level-2" : "level-3", madeId: null, note });

async function makeOne({ language, outage }: z.infer<typeof requestSchema>, leaving: AbortSignal): Promise<MadeAnswer> {
  if (!maker) return oneOfOurs(NO_KEY);
  try {
    const form = await maker.make({ language, outage, signal: AbortSignal.any([leaving, AbortSignal.timeout(LONGEST_WAIT_MS)]) });
    return form ? { levelId: "made", madeId: await shelf.keep(form), note: null } : oneOfOurs(NOT_MADE);
  } catch (error: unknown) {
    if (!(error instanceof SarvamProblem)) throw error;
    return oneOfOurs(NOT_MADE);
  }
}

export async function POST(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (!(online ? online.isOurs(request) : isLocal(request)) || !type.startsWith("application/json")) {
    return Response.json({ message: "Only from the game itself" }, { status: 403 });
  }
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: `Use ${SHORTEST_OUTAGE} to ${LONGEST_OUTAGE} characters.` }, { status: 400 });
  const { visitor, cookie } = visitOf(request);
  const headers = { "cache-control": "no-store", ...(online ? { "set-cookie": cookie } : {}) };
  if (online && maker) {
    if (!(await online.purse.hasRoomFor(RUPEES_TO_START))) return Response.json({ message: DAY_OVER }, { status: 409, headers });
    if (!(await shelf.takeToday(visitor))) return Response.json({ message: USED }, { status: 409, headers });
  }
  return Response.json(await makeOne(parsed.data, request.signal), { headers });
}
