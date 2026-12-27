export function clockFrom(startsAt: string, elapsedSeconds: number): string {
  const [hours = 0, minutes = 0] = startsAt.split(":").map(Number);
  const total = hours * 60 + minutes + Math.floor(elapsedSeconds / 60);
  return `${Math.floor(total / 60) % 12 || 12}:${String(total % 60).padStart(2, "0")} AM`;
}
