import type { Said } from "@/game/rules/types";
import { languageOf } from "@/game/shapes";
import { inLanguage } from "@/levels/words";
import { fill, type StoryNow } from "./facts";
import type { StoryLine } from "./form";

export function sayStory(now: StoryNow, line: StoryLine): Said {
  const { language } = now.state;
  if (line.who === "karthik") {
    const text = fill(now, line.says);
    return { who: line.who, spokenIn: "english", text, subtitle: text };
  }
  if (line.who === "divya") return { who: line.who, spokenIn: "hindi", text: fill(now, line.says.hindi), subtitle: fill(now, line.says.english) };
  return { who: line.who, spokenIn: languageOf({ who: line.who, language }), text: fill(now, inLanguage(line.says, language)), subtitle: fill(now, line.says.english) };
}
