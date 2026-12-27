import type { Language } from "@/game/shapes";

type HoursInput = { readonly hours: number; readonly language: Language; readonly alone?: boolean };

export function hoursText({ hours, language, alone = false }: HoursInput): string {
  const isMinutes = hours < 1 && hours !== 0.5;
  const count = isMinutes ? Math.max(1, Math.round(hours * 60)) : Number(hours.toFixed(1));
  if (language === "tamil") {
    if (isMinutes) return `${count} நிமிஷ`;
    return `${count === 0.5 ? "அரை" : count === 1 ? "ஒரு" : count} மணி நேர`;
  }
  if (language === "hindi") {
    if (isMinutes) return `${count} मिनट`;
    return `${count === 0.5 ? "आधे" : count === 1 ? "एक" : count} घंटे`;
  }
  if (count === 0.5) return alone ? "half an hour" : "half hour";
  if (count === 1) return isMinutes ? `${alone ? "a " : ""}minute` : `${alone ? "an " : ""}hour`;
  return `${count} ${isMinutes ? "minutes" : "hours"}`;
}
