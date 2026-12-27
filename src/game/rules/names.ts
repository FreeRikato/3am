import type { Teammate } from "@/game/shapes";

export const NAME_OF: Record<Teammate, string> = { karthik: "Karthik", selvam: "Selvam", divya: "Divya" };

const NAMES: readonly (readonly [Teammate, RegExp])[] = [
  ["karthik", /\bkarth?i(c?k)?\b|கார்த்தி|कार्ति|कार्थि/i],
  ["divya", /\bdivi?y?a\b|திவ்ய|दिव्य/i],
  ["selvam", /\bselva(m|n)?\b|செல்வ|सेल्व/i],
];

export function namedIn(heard: string): Teammate | null {
  const found = NAMES.map(([who, name]) => ({ who, at: heard.search(name) })).filter(({ at }) => at !== -1);
  return found.toSorted((one, other) => one.at - other.at)[0]?.who ?? null;
}

export const namesSelvam = (heard: string): boolean => NAMES.some(([who, name]) => who === "selvam" && name.test(heard));
export const namesSomeoneElse = (heard: string): boolean => NAMES.some(([who, name]) => who !== "selvam" && name.test(heard));
