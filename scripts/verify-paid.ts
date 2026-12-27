import { mkdirSync, writeFileSync } from "node:fs";
import { createSarvamBrain } from "@/game/brain";
import { startCall } from "@/game/rules";
import type { GameState, Language } from "@/game/shapes";
import { level1 } from "@/levels/level-1";
import { heldOutOrders } from "../checks/orders/held-out";
import { describeSteps, isExpected, KARTHIK_ASKED, type Order } from "../checks/orders/order";
import { orders } from "../checks/orders/orders";
import { openSarvam, percentile, RESULTS_FOLDER, spendReport } from "./sarvam";

const AT_ONCE = 6;
const TARGET = 95;
const heldOut = process.argv.includes("--held-out");
const runs = Number(process.argv.find((arg) => arg.startsWith("--runs="))?.slice(7) ?? 1);

const languageOf = ({ language }: Order): Language =>
  language.startsWith("tamil") ? "tamil" : language.startsWith("hindi") ? "hindi" : "english";

function stateFor(order: Order): GameState {
  const start = startCall({ level: level1, callId: "paid", language: languageOf(order), hints: true });
  const talk = order.before === null ? start.talk : [...start.talk, { who: order.before === KARTHIK_ASKED.before ? ("karthik" as const) : ("selvam" as const), text: order.before }];
  return { ...start, pendingYes: order.pendingYes, talk };
}

const latencies: number[] = [];
const problems: string[] = [];
const brain = createSarvamBrain({
  sarvam: openSarvam({ paceMs: 600, latencies }),
  onProblem: (problem) => problems.push(problem),
});

const chosen = heldOut ? heldOutOrders : orders;
const queue = Array.from({ length: runs }, () => chosen).flat();
const results: { language: Language; text: string; right: boolean; got: string; expected: string }[] = [];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let order = queue.shift(); order; order = queue.shift()) {
      const { steps } = await brain.understand({ level: level1, state: stateFor(order), heard: order.text });
      const right = isExpected(order, steps);
      results.push({ language: languageOf(order), text: order.text, right, got: describeSteps(steps), expected: describeSteps(order.expected) });
    }
  }),
);

const rows = (["tamil", "hindi", "english"] as const).map((language) => {
  const own = results.filter((result) => result.language === language);
  const right = own.filter((result) => result.right).length;
  return { language, right, total: own.length, percent: Math.round((right / own.length) * 1000) / 10 };
});
const latency = { medianMs: percentile(latencies, 0.5), p95Ms: percentile(latencies, 0.95) };
const name = heldOut ? "held-out orders" : "orders";

for (const { text, got, expected } of results.filter((result) => !result.right)) {
  console.log(heldOut ? "  - a held-out order was missed" : `  - ${text}\n    wanted ${expected}, got ${got}`);
}
console.log(`\nPaid scorecard: ${name}, ${runs} run${runs === 1 ? "" : "s"}`);
for (const { language, right, total, percent } of rows) console.log(`${language.padEnd(10)}${right}/${total}${String(percent).padStart(8)}%`);
console.log(`Latency: median ${latency.medianMs} ms, 95th percentile ${latency.p95Ms} ms`);
if (problems.length > 0) console.log(`Problems: ${[...new Set(problems)].join("; ")} (${problems.length})`);
console.log(spendReport());
mkdirSync(RESULTS_FOLDER, { recursive: true });
writeFileSync(`${RESULTS_FOLDER}/${heldOut ? "held-out" : "orders"}.json`, `${JSON.stringify({ runs, rows, latency, problems, results }, null, 2)}\n`);
process.exitCode = rows.every(({ percent }) => percent >= TARGET) ? 0 : 1;
