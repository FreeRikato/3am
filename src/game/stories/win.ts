import type { GameState, Language } from "@/game/shapes";
import { keywordStoryBrain } from "./brain";
import { nextHint } from "./facts";
import type { Story } from "./form";
import { startSecondCall, startStory, takeStoryTurn } from "./turn";

const MOST_TURNS = 10;

async function followHints(story: Story, language: Language, first: string | null): Promise<GameState> {
  let state = startStory({ story, callId: "check", language, hints: true });
  let heard = first;
  for (let turn = 1; turn <= MOST_TURNS; turn += 1) {
    if (state.outcome === "second_call") state = startSecondCall({ story, state });
    if (state.outcome !== null) return state;
    const words = heard ?? (state.pendingYes.length > 0 ? "yes" : nextHint({ story, state })?.say[language === "tamil" || language === "hindi" ? language : "english"]);
    heard = null;
    if (words === undefined) return state;
    const choices = await keywordStoryBrain.choose({ story, state, heard: words });
    state = takeStoryTurn({ story, state, turn: state.turn + 1, heard: words, choices }).state;
  }
  return state;
}

export async function winsOnHints(story: Story, language: Language): Promise<boolean> {
  const tempting = story.steps.find(({ kind }) => kind === "tempting_fix");
  const byHints = await followHints(story, language, null);
  const afterTempting = await followHints(story, language, tempting?.about ?? null);
  return byHints.outcome === "won" && byHints.part === 1 && afterTempting.outcome === "won" && afterTempting.part === 2;
}
