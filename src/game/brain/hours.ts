import type { Action, GameState, LevelFacts } from "@/game/shapes";

const SAYS_A_TIME = /\d|hour|minute|\bday|night|week|morning|evening|மணி|நிமிஷ|நாள்|நேத்து|घंट|मिनट|दिन|कल |शाम|रात/i;
const SOME_OF_THEM = /\bold|recent|latest|பழைய|பழசு|पुरान|नए/i;
const ALL_OF_THEM = /\b(all|everything|every|entire|whole|anything|nothing|single)\b|எல்லா|முழு|எதையும்|எதுவும்|ஒண்ணும்|सब|सार[ेाी]|सभी|पूर[ेाी]|एक भी|कुछ/i;

type Heard = { readonly level: LevelFacts; readonly state: GameState; readonly heard: string };

export function settleHours({ level, state, heard }: Heard, steps: readonly Action[]): Action[] {
  const [asked] = state.pendingYes;
  const usual = level.logs.usualKeepHours;
  const settled = (): number => {
    if (SOME_OF_THEM.test(heard)) return usual;
    if (ALL_OF_THEM.test(heard)) return 0;
    return asked?.do === "delete_logs" ? asked.keep_last_hours : usual;
  };
  return steps.map((step) => (step.do === "delete_logs" && !SAYS_A_TIME.test(heard) ? { ...step, keep_last_hours: settled() } : step));
}
