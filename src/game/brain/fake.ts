import type { BrainForm } from "@/game/shapes";
import type { Brain } from "./index";

export function createFakeBrain(answers: Readonly<Record<string, BrainForm>>): Brain {
  const known = new Map(Object.entries(answers));
  return {
    understand: async ({ heard }) => known.get(heard) ?? { do: "unclear", say: "Say that again?" },
    writeLine: async ({ facts }) => ({ text: facts, subtitle: facts }),
  };
}
