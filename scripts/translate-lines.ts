import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { STEPS } from "@/components/call/next-step";
import { spokenPhrases } from "@/game/voice/phrases";
import { MORE_LANGUAGES, SCRIPT_OF, type MoreLanguage } from "@/game/shapes/talk";
import { wordsSchema } from "@/game/stories/form";
import { level1Lines } from "@/levels/level-1-lines";
import { commonLines } from "@/levels/story-common";
import { stories } from "@/levels/stories";
import { openSarvam, spendReport } from "./sarvam";

type Phrase = { readonly english: string; readonly hindi: string; readonly tamil: string };

const BATCH = 8;
const TRIES = 4;
const sarvam = openSarvam({ paceMs: 260 });
const asked = process.argv.slice(2);
const onlyStories = asked.includes("stories");
const languages = asked.some((one) => one !== "stories") ? MORE_LANGUAGES.filter((language) => asked.includes(language)) : MORE_LANGUAGES;

const spoken: readonly Phrase[] = [...Object.values(level1Lines), ...spokenPhrases];
const hints: readonly Phrase[] = Object.values(STEPS).map(({ say }) => say);
const answerSchema = z.strictObject({ lines: z.array(z.string().min(1)) });
const blanks = (text: string) => (text.match(/\{[\w-]+\}/g) ?? []).toSorted().join();
const names = (text: string) => (text.match(/Selvam|Karthik|Divya/g) ?? []).toSorted().join();
const numbers = (text: string) => (text.replace(/\{[\w-]+\}/g, "").match(/\d+/g) ?? []).toSorted().join();

const quotes = (text: string) => (text.match(/"[^"]+"/g) ?? []).toSorted().join();
const isFinished = (text: string) => /[.?!…।]\s*$/.test(text);
const onlyIts = (language: MoreLanguage, text: string) => !new RegExp(`(?!${SCRIPT_OF[language].source}|\\p{Script=Latin}|\\p{Script=Inherited}|\\p{Script=Common})\\p{L}`, "u").test(text);

const isGood = (language: MoreLanguage, { english }: Phrase, line = ""): boolean =>
  blanks(line) === blanks(english) && names(line) === names(english) && numbers(line) === numbers(english) && quotes(line) === quotes(english) && SCRIPT_OF[language].test(line) && onlyIts(language, line) && (!isFinished(english) || isFinished(line)) && line.length < 40 + english.length * 2.5;

async function ask(language: MoreLanguage, batch: readonly Phrase[], temperature: number): Promise<readonly string[]> {
  const content = await sarvam.chat({
    temperature,
    maxTokens: 2400,
    schema: { name: "lines", schema: { type: "object", properties: { lines: { type: "array", items: { type: "string" } } }, required: ["lines"], additionalProperties: false } },
    messages: [
      {
        role: "system",
        content: `You rewrite short phone lines into everyday spoken ${language}, the way a friendly young engineer talks to a teammate at night, never formal or bookish. Selvam, a man, is speaking, except for lines that give him an order. Write in the ${language} script. Keep tech words in English letters, as in the Hindi and Tamil versions: disk, logs, server, orders, percent, GB, delete, restart, debug logging, release, app, errors, shop, client. Keep the names Selvam, Karthik and Divya in English letters. Copy blanks such as {percent} or {hours} exactly, and put them where they fit. Keep digits as digits. Keep quoted English text as it is. Keep the meaning exactly: never add or drop a "not". End each line with a full stop or a question mark when the English does. Answer with one line for each line given, in the same order, as JSON on one line.`,
      },
      { role: "user", content: batch.map(({ english, hindi, tamil }, index) => `${index + 1}. English: ${english}\n   Hindi: ${hindi}\n   Tamil: ${tamil}`).join("\n") },
    ],
  });
  const parsed = answerSchema.safeParse(JSON.parse(content));
  return parsed.success ? parsed.data.lines : [];
}

async function translate(language: MoreLanguage, phrases: readonly Phrase[], known: Readonly<Record<string, string>>) {
  const done: Record<string, string> = Object.fromEntries(phrases.flatMap((phrase) => (isGood(language, phrase, known[phrase.english]) ? [[phrase.english, known[phrase.english] ?? ""]] : [])));
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const left = phrases.filter(({ english }) => !(english in done));
    const size = attempt < 2 ? BATCH : 1;
    const batches = Array.from({ length: Math.ceil(left.length / size) }, (_, index) => left.slice(index * size, (index + 1) * size));
    await Promise.all(
      batches.map(async (batch) => {
        const lines = await ask(language, batch, 0.2 + attempt * 0.2).catch((error: unknown) => (console.warn(language, String(error).slice(0, 90)), []));
        if (lines.length !== batch.length) return;
        for (const [index, phrase] of batch.entries()) if (isGood(language, phrase, lines[index])) done[phrase.english] = lines[index] ?? "";
      }),
    );
  }
  const missing = phrases.filter(({ english }) => !(english in done));
  console.log(`${language}: ${phrases.length - missing.length} of ${phrases.length}${missing.length > 0 ? `, missing ${JSON.stringify(missing.map(({ english }) => english))}` : ""}`);
  return Object.fromEntries(phrases.flatMap(({ english }) => (done[english] ? [[english, done[english]]] : [])));
}

const readKnown = (file: string): Record<string, string> => (existsSync(file) ? z.record(z.string(), z.string()).parse(JSON.parse(readFileSync(file, "utf8"))) : {});

const wordsIn = (value: unknown): readonly Phrase[] => {
  const words = wordsSchema.safeParse(value);
  if (words.success) return [words.data];
  return typeof value === "object" && value !== null ? Object.values(value).flatMap(wordsIn) : [];
};
const storyHints = Object.values(stories).flatMap(({ hints: all }) => all.map(({ say }) => say));
const storyLines = [...wordsIn(commonLines), ...wordsIn(Object.values(stories))];

for (const [folder, phrases] of [
  ["src/levels/translations", spoken],
  ["src/components/call/hint-words", hints],
  ["src/levels/story-translations", storyLines],
  ["src/components/call/story-hint-words", storyHints],
] as const) {
  if (onlyStories && !folder.includes("story")) continue;
  mkdirSync(folder, { recursive: true });
  await Promise.all(
    languages.map(async (language) => {
      const file = `${folder}/${language}.json`;
      writeFileSync(file, `${JSON.stringify(await translate(language, phrases, readKnown(file)), null, 2)}\n`);
    }),
  );
}
console.log(spendReport());
