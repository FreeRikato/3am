import type { Action, DivyaLineId, KarthikLineId, Teammate } from "@/game/shapes";
import { fillBlanks, sayLine, type Blanks } from "./facts";
import { isFull } from "./disk";
import { isNamed, NAME_OF } from "./names";
import { judgeUpdate } from "./update";
import type { Now, Said } from "./types";

export const MOST_SPEAKERS = 2;

export function sayKarthik(now: Now, id: KarthikLineId, blanks?: Blanks): Said {
  const text = fillBlanks(now, now.level.team.karthik[id], "english", blanks);
  return { who: "karthik", spokenIn: "english", text, subtitle: text };
}

export function sayDivya(now: Now, id: DivyaLineId, blanks?: Blanks): Said {
  const { hindi, english } = now.level.team.divya[id];
  return { who: "divya", spokenIn: "hindi", text: fillBlanks(now, hindi, "hindi", blanks), subtitle: fillBlanks(now, english, "english", blanks) };
}

type TeamStep = Extract<Action, { do: "ask_team" | "tell_client" }>;
const turnOf = ({ who }: Said): Teammate => (who === "customer" ? "divya" : who);
export const isForTeam = (step: Action): step is TeamStep => step.do === "ask_team" || step.do === "tell_client";

export function answerFromTeam(now: Now, step: TeamStep): Said {
  if (step.do === "tell_client") return sayKarthik(now, judgeUpdate(now, step).line);
  const full = isFull(now.state);
  switch (step.about) {
    case "customers":
    case "voice_notes":
      return sayDivya(now, full ? "customers_down" : "customers_up");
    case "orders":
      return sayDivya(now, full ? "orders_down" : "orders_up");
    case "client":
      return sayKarthik(now, full ? "client_down" : "client_up");
  }
}

const CLIENT = /\bclient\b|கிளையன்ட்|கிளையண்ட்|க்ளையன்ட்|क्लाइंट|क्लाएंट|क्लायंट/i;
const CUSTOMERS = /customer|கஸ்டமர்|कस्टमर|ग्राहक/i;

export function askRightPerson(heard: string, step: Action, named: Teammate | null): Action {
  if (step.do === "ask_team" && step.about !== "orders" && CLIENT.test(heard) && !CUSTOMERS.test(heard)) return { do: "ask_team", about: "client" };
  if (step.do !== "answer_question" || step.about !== "problem" || named === null || named === "selvam") return step;
  return { do: "ask_team", about: named === "karthik" ? "client" : "customers" };
}

function handOver(now: Now, from: Teammate, to: Teammate): Said {
  const blanks = { name: NAME_OF[to] };
  if (from === "karthik") return sayKarthik(now, "hand_over", blanks);
  return from === "divya" ? sayDivya(now, "hand_over", blanks) : sayLine(now, "hand_over", blanks);
}

type Turns = { readonly heard: string; readonly named: Teammate | null; readonly facts: readonly Said[] };

export function inTurns(now: Now, { heard, named, facts }: Turns): readonly Said[] {
  const isWaiting = now.state.pendingYes.length > 0;
  const speakers = [...new Set(facts.map(turnOf))].toSorted((one, other) =>
    isWaiting ? Number(one === "selvam") - Number(other === "selvam") : 0,
  );
  const [only] = speakers;
  if (named && only && speakers.length === 1 && !isNamed(heard, only)) return [handOver(now, named, only), ...facts];
  const kept = isWaiting && speakers.length > MOST_SPEAKERS ? [speakers[0], "selvam"] : speakers.slice(0, MOST_SPEAKERS);
  return kept.flatMap((speaker) => facts.filter((fact) => turnOf(fact) === speaker));
}
