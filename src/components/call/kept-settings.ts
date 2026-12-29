import { z } from "zod";
import { languageSchema, OUR_NAMES, teamNamesSchema } from "@/game/shapes";

const KEPT_AS = "settings";

const settingsSchema = z.object({ language: languageSchema, hints: z.boolean(), names: teamNamesSchema });
export type Settings = z.infer<typeof settingsSchema>;

export const OUR_SETTINGS: Settings = { language: "tamil", hints: true, names: OUR_NAMES };

export function keptSettings(): Settings {
  try {
    const kept = settingsSchema.safeParse(JSON.parse(localStorage.getItem(KEPT_AS) ?? "null"));
    return kept.success ? kept.data : OUR_SETTINGS;
  } catch {
    return OUR_SETTINGS;
  }
}

export function keepSettings({ language, hints, names }: Settings): void {
  try {
    localStorage.setItem(KEPT_AS, JSON.stringify({ language, hints, names }));
  } catch {
    return;
  }
}
