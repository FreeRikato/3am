import { OUR_NAMES, teamNamesSchema, type TeamNames } from "@/game/shapes";

const KEPT_AS = "team-names";

export function keptNames(): TeamNames {
  try {
    const kept = teamNamesSchema.safeParse(JSON.parse(localStorage.getItem(KEPT_AS) ?? "null"));
    return kept.success ? kept.data : OUR_NAMES;
  } catch {
    return OUR_NAMES;
  }
}

export function keepNames(names: TeamNames): void {
  try {
    localStorage.setItem(KEPT_AS, JSON.stringify(names));
  } catch {
    return;
  }
}
