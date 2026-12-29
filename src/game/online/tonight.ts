import { z } from "zod";

const DAY_MS = 24 * 60 * 60 * 1000;
const dayNumber = (day: string): number => Date.parse(`${day}T00:00:00Z`) / DAY_MS;

export type LevelIds = readonly [string, ...string[]];

export function pickTonight({ day, levelIds }: { readonly day: string; readonly levelIds: LevelIds }): string {
  return levelIds[dayNumber(day) % levelIds.length] ?? levelIds[0];
}

export const streakSchema = z.strictObject({ day: z.iso.date(), days: z.int().positive(), usedFreeDay: z.boolean() });
export type Streak = z.infer<typeof streakSchema>;

export function playOn(streak: Streak | null, day: string): Streak {
  if (!streak) return { day, days: 1, usedFreeDay: false };
  const gap = dayNumber(day) - dayNumber(streak.day);
  if (gap <= 0) return streak;
  if (gap === 1) return { ...streak, day, days: streak.days + 1 };
  if (gap === 2 && !streak.usedFreeDay) return { day, days: streak.days + 1, usedFreeDay: true };
  return { day, days: 1, usedFreeDay: false };
}

export function daysAlive(streak: Streak | null, today: string): number {
  if (!streak) return 0;
  const gap = dayNumber(today) - dayNumber(streak.day);
  return gap <= (streak.usedFreeDay ? 1 : 2) ? streak.days : 0;
}
