import "server-only";

const SHORTEST = 2;
const LONGEST = 16;
const ALLOWED = /^[\p{L}\p{Nd}][\p{L}\p{M}\p{Nd} ]*$/u;
const INVISIBLE = /\p{Default_Ignorable_Code_Point}/u;
const LOOKALIKES: Readonly<Record<string, string>> = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t" };
const BLOCKED_ANYWHERE = ["fuck", "nigger", "faggot", "chutiya", "madarchod", "behenchod", "bhenchod", "thevdiya", "thevidiya", "चूतिया", "मादरचोद", "புண்டை", "தேவடியா"];
const BLOCKED_WORDS = new Set(["shit", "cunt", "bitch", "slut", "whore", "rape", "rapist", "nazi", "hitler", "porn", "punda", "randi", "gandu"]);

export type NicknameResult = { readonly success: true; readonly data: string } | { readonly success: false; readonly error: "bad_name" | "rude_name" };

export function readNickname(sent: string): NicknameResult {
  const nickname = sent.normalize("NFC").trim().replace(/ +/g, " ");
  const { length } = [...nickname];
  if (length < SHORTEST || length > LONGEST || !ALLOWED.test(nickname) || INVISIBLE.test(nickname)) return { success: false, error: "bad_name" };
  const plain = nickname.normalize("NFKC").toLowerCase().replace(/[013457]/g, (digit) => LOOKALIKES[digit] ?? digit);
  const together = plain.replaceAll(" ", "");
  const isRude = BLOCKED_ANYWHERE.some((word) => together.includes(word.normalize("NFKC"))) || [...plain.split(" "), together].some((word) => BLOCKED_WORDS.has(word));
  return isRude ? { success: false, error: "rude_name" } : { success: true, data: nickname };
}
