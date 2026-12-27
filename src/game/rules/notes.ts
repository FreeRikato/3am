import type { GameState, NoteId } from "@/game/shapes";
import { isFull } from "./disk";
import { fillBlanks } from "./facts";
import { sayDivya } from "./team";
import type { Now, Said } from "./types";

const IN_ORDER: Record<GameState["part"], readonly NoteId[]> = {
  1: ["pay_fails", "cart_kept", "app_retries"],
  2: ["app_retries", "pay_fails", "cart_kept"],
};

type Asked = { readonly about: "customers" | "voice_notes"; readonly canPlay: boolean };
type Answer = { readonly state: GameState; readonly facts: readonly Said[] };

export function hearCustomers(now: Now, { about, canPlay }: Asked): Answer {
  const { level, state } = now;
  const { offered, played } = state.notes;
  const next = IN_ORDER[state.part].find((id) => !played.includes(id));
  if (about === "voice_notes" && canPlay) {
    if (!next) return { state, facts: [sayDivya(now, "no_more_notes")] };
    const { spokenIn, text, english, means } = level.notes[next];
    return {
      state: { ...state, notes: { offered: true, played: [...played, next] } },
      facts: [
        { who: "customer", spokenIn, text, subtitle: english },
        { who: "divya", spokenIn: "hindi", text: fillBlanks(now, means.hindi, "hindi"), subtitle: fillBlanks(now, means.english, "english") },
      ],
    };
  }
  const answer = sayDivya(now, isFull(state) ? "customers_down" : "customers_up");
  if (!canPlay || offered || !next) return { state, facts: [answer] };
  return {
    state: { ...state, offered: { do: "ask_team", about: "voice_notes" }, notes: { ...state.notes, offered: true } },
    facts: [answer, sayDivya(now, "offer_note")],
  };
}
