import type { Action, GameState, LevelFacts } from "@/game/shapes";

const SAYS_A_TIME = /\d|hour|minute|\bday|night|week|morning|evening|மணி|நிமிஷ|நாள்|நேத்து|घंट|मिनट|दिन|कल |शाम|रात/i;
const SOME_OF_THEM = /\bold|recent|latest|பழைய|பழசு|पुरान|नए/i;
const ALL_OF_THEM = /\b(all|everything|every|entire|whole|anything|nothing|single)\b|எல்லா|முழு|எதையும்|எதுவும்|ஒண்ணும்|सब|सार[ेाी]|सभी|पूर[ेाी]|एक भी|कुछ/i;

const NOT_ALL = /\b(don['’]?t|do not|not) ((delete|clear|remove|wipe) )?(all|everything)\b|(सब|सारे)( कुछ| logs)? (delete )?मत|எல்லா\S* ((logs\S*|delete) )*(பண்ணாத|வேண்டாம்|வேணாம்)/i;

const SIZES = /\d+(\.\d+)?\s*(gb|mb|%|percent)/gi;
const HALF = /half an? (hour)|half (hour)|அரை (மணி)|आध[ेा] (घंट)/gi;
const AMOUNT = /([\d.]+|[\p{L}\p{M}]+)\s*(hour|hr|மணி(?!க்கு)|घंट|minute|நிமிஷ|मिनट)/giu;
const MINUTES = /minute|நிமிஷ|मिनट/i;
const NUMBERS: readonly (readonly string[])[] = [
  ["one", "an", "last", "ஒரு", "एक"],
  ["two", "ரெண்டு", "இரண்டு", "दो"],
  ["three", "மூணு", "மூன்று", "तीन"],
  ["four", "நாலு", "நான்கு", "चार"],
  ["five", "அஞ்சு", "ஐந்து", "पांच", "पाँच"],
  ["six", "ஆறு", "छह", "छः"],
];

type Heard = { readonly level: LevelFacts; readonly state: GameState; readonly heard: string };

function hoursSaid(heard: string): number | null {
  if (/and a half/i.test(heard)) return null;
  const said = [...heard.replace(HALF, "0.5 $1$2$3$4").matchAll(AMOUNT)].map(([, amount = "", unit = ""]) => {
    const word = NUMBERS.findIndex((names) => names.includes(amount.toLowerCase())) + 1;
    return (word || Number(amount)) / (MINUTES.test(unit) ? 60 : 1);
  });
  const [hours] = said;
  return said.length === 1 && hours !== undefined && Number.isFinite(hours) ? hours : null;
}

export function settleHours({ level, state, heard }: Heard, steps: readonly Action[]): Action[] {
  const [asked] = state.pendingYes;
  const usual = level.logs.usualKeepHours;
  const settled = (written: number): number => {
    const said = hoursSaid(heard);
    if (said !== null) return said;
    if (SAYS_A_TIME.test(heard.replace(SIZES, " "))) return written;
    if (SOME_OF_THEM.test(heard) || NOT_ALL.test(heard)) return usual;
    if (ALL_OF_THEM.test(heard)) return 0;
    return asked?.do === "delete_logs" ? asked.keep_last_hours : usual;
  };
  return steps.map((step) => (step.do === "delete_logs" ? { ...step, keep_last_hours: settled(step.keep_last_hours) } : step));
}
