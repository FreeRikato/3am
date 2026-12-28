export const CALLS_PER_PERSON = 5;
export const RUPEES_PER_DAY = 50;
export const RUPEES_IN_TOTAL = 500;
export const RUPEES_TO_START = 5;
export const PLAYERS_AT_ONCE = 4;
export const TURNS_PER_CALL = 40;
export const TURNS_PER_MINUTE = 12;
export const IDLE_MS = 120_000;

const indianDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", dateStyle: "short" });
export const dayIn = (now: number): string => indianDay.format(now);
