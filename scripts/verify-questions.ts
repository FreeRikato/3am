import { mkdirSync, writeFileSync } from "node:fs";
import { createSarvamBrain } from "@/game/brain";
import { createGame } from "@/game/play";
import { startCall } from "@/game/rules";
import { pretendServer } from "@/game/server";
import type { GameState } from "@/game/shapes";
import { createMemoryStore } from "@/game/store";
import { level1 } from "@/levels/level-1";
import type { Question } from "../checks/questions/question";
import { heldOutQuestions, questions } from "../checks/questions/questions";
import { openSarvam, RESULTS_FOLDER, spendReport } from "./sarvam";

const COUNT_ERRORS = { do: "look_up", command: "grep -c ERROR /var/log/shop/app.log" } as const;
const heldOut = process.argv.includes("--held-out");
const brain = createSarvamBrain({ sarvam: openSarvam({ paceMs: 1050 }) });

function stateFor({ language, when }: Question): GameState {
  const start = startCall({ level: level1, callId: "question", language, hints: true });
  if (when === "start") return start;
  const down = Array.from({ length: 4 }, (_, turn) => ({ elapsedSeconds: turn * 120, usedGb: level1.disk.sizeGb }));
  const cleared = { ...start, clock: { elapsedSeconds: 600 }, diskReadings: [...start.diskReadings, ...down] };
  return { ...cleared, part: 2, disk: { ...start.disk, logsGb: when === "fixed" ? 90 : 120 } };
}

const results = await Promise.all(
  (heldOut ? heldOutQuestions : questions).map(async (question) => {
    const store = createMemoryStore();
    await store.save(stateFor(question));
    const replaced: string[] = [];
    const game = createGame({
      level: level1,
      brain,
      server: pretendServer,
      store,
      onLine: ({ written, used }) => written !== used && replaced.push(`${written.text} / ${written.subtitle}`),
    });
    const latest = async () => (await store.load({ callId: "question" })) ?? stateFor(question);
    const events = await game.say({ callId: "question", turn: 1, heard: question.text });
    const line = events.find((event) => event.type === "line");
    const screen = events.find((event) => event.type === "screen");
    const subtitle = line?.subtitle ?? "";
    const errors = (await pretendServer.run({ level: level1, state: await latest(), action: COUNT_ERRORS })).output;
    const right = (!question.countsErrors || subtitle.includes(errors)) && question.answers.test(subtitle) && !question.avoids?.test(subtitle);
    return { asked: question.text, right, said: line?.text ?? "", subtitle, screen: screen && `${screen.command} => ${screen.output.slice(-90)}`, replaced };
  }),
);

for (const { asked, right, said, subtitle, screen, replaced } of results) {
  console.log(`${right ? "ok  " : "MISS"} ${asked}\n     ${said}\n     ${subtitle}${screen ? `\n     $ ${screen.replaceAll("\n", " | ")}` : ""}`);
  for (const line of replaced) console.log(`     replaced: ${line}`);
}
console.log(`\nQuestions answered: ${results.filter((one) => one.right).length} of ${results.length}${heldOut ? ", held out" : ""}`);
console.log(spendReport());
mkdirSync(RESULTS_FOLDER, { recursive: true });
writeFileSync(`${RESULTS_FOLDER}/questions${heldOut ? "-held-out" : ""}.json`, `${JSON.stringify(results, null, 2)}\n`);
process.exitCode = results.every((one) => one.right) ? 0 : 1;
