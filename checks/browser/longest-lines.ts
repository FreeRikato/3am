import { level1 } from "../../src/levels/level-1";
import { sayDivya, sayKarthik } from "../../src/game/rules/team";
import { choiceOf } from "../../src/game/stories/brain";
import { startStory, takeStoryTurn } from "../../src/game/stories/turn";
import { stories } from "../../src/levels/stories";
import type { Action, DivyaLineId, GameState, KarthikLineId, Language } from "../../src/game/shapes";
import { deleteEverything, order, secondCallAt, stateWith } from "../helpers";

export type LongLine = { readonly who: string; readonly spokenIn: string; readonly text: string; readonly subtitle: string };

const steps: readonly Action[] = [
  { do: "check_errors" },
  { do: "check_disk" },
  { do: "find_big" },
  { do: "find_log_writer" },
  { do: "turn_off_debug" },
  { do: "undo_release" },
  { do: "restart" },
  { do: "add_disk" },
  { do: "delete_logs", keep_last_hours: 0.5 },
  deleteEverything,
  { do: "open_page", page: "releases" },
  { do: "answer_question", about: "problem" },
  { do: "answer_question", about: "deleting" },
  { do: "explain", topic: "debug_logging" },
  { do: "wont_do", about: "database" },
];
const PER_LANGUAGE = 14;
const size = ({ text, subtitle }: LongLine) => text.length + subtitle.length;

async function linesIn(language: Language): Promise<LongLine[]> {
  const starts: GameState[] = [stateWith({ language }), { ...secondCallAt(70), language }];
  const orders = steps.flatMap((one) => steps.flatMap((two) => (one === two ? [[one]] : [[one, two], [one, two, { do: "check_errors" } as const]])));
  const results = await Promise.all(starts.flatMap((state) => orders.map((actions) => order(state, actions))));
  const said = results.flatMap(({ told }) => {
    const facts = told?.facts.filter(({ who }) => who === "selvam") ?? [];
    const join = (part: "text" | "subtitle") => facts.map((fact) => fact[part]).join(" ");
    return facts.length > 0 ? [{ who: "selvam", spokenIn: language, text: join("text"), subtitle: join("subtitle") }] : [];
  });
  const sorted = [...new Map(said.map((line) => [line.text, line])).values()].toSorted((one, other) => size(other) - size(one));
  const asks = ({ text }: LongLine) => text.includes("Sure");
  return [...sorted.filter(asks).slice(0, PER_LANGUAGE), ...sorted.filter((line) => !asks(line)).slice(0, PER_LANGUAGE)];
}

const PER_STORY = 6;

export function storyLinesIn(language: Language): LongLine[] {
  return Object.values(stories).flatMap((story) => {
    const state = startStory({ story, callId: "long", language, hints: true });
    const orders = story.steps.flatMap((one) => story.steps.flatMap((two) => story.steps.map((three) => [...new Set([one.id, two.id, three.id])])));
    const said = orders.flatMap((ids) => takeStoryTurn({ story, state, turn: 1, heard: "Do it all", choices: ids.map((id) => choiceOf(story, id)) }).lines);
    const sorted = [...new Map(said.map((line) => [line.text, line])).values()].toSorted((one, other) => size(other) - size(one));
    const asks = ({ text }: LongLine) => text.includes("Sure");
    return [...sorted.filter(asks).slice(0, PER_STORY), ...sorted.filter((line) => !asks(line)).slice(0, PER_STORY)];
  });
}

export async function longestLines(): Promise<LongLine[]> {
  const now = { level: level1, state: stateWith() };
  const karthik = (Object.keys(level1.team.karthik) as KarthikLineId[]).map((id) => sayKarthik(now, id, { name: "Selvam" }));
  const divya = (Object.keys(level1.team.divya) as DivyaLineId[]).map((id) => sayDivya(now, id, { name: "Selvam" }));
  const notes = Object.values(level1.notes).map(({ spokenIn, text, english }) => ({ who: "customer", spokenIn, text, subtitle: english }));
  const own = await Promise.all((["tamil", "hindi", "english"] as const).map(linesIn));
  const later = (["tamil", "hindi", "english"] as const).flatMap(storyLinesIn);
  return [...own.flat(), ...later, ...karthik, ...divya, ...notes];
}
