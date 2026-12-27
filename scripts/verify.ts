import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { heldOutOrders } from "../checks/orders/held-out";
import { orders } from "../checks/orders/orders";
import { readPlaywright, readVitest, type Check } from "./reports";
import { callsUsed, SARVAM_CALL_CAP } from "./sarvam-budget";

const FOLDER = ".verify";
const VITEST_REPORT = `${FOLDER}/vitest.json`;
const PLAYWRIGHT_REPORT = `${FOLDER}/playwright.json`;

type Layer = {
  readonly name: string;
  readonly command: readonly [string, ...string[]];
  readonly read?: () => Check[];
};

function run([program, ...args]: Layer["command"]): Promise<{ passed: boolean; output: string }> {
  return new Promise((done) => {
    const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1", PLAYWRIGHT_JSON_OUTPUT_NAME: PLAYWRIGHT_REPORT };
    const child = spawn(program, args, { env, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", (error) => done({ passed: false, output: error.message }));
    child.on("close", (code) => done({ passed: code === 0, output }));
  });
}

function readChecks({ name, read }: Layer, passed: boolean): Check[] {
  const whole: Check = { group: "scaffold", layer: name, name, status: passed ? "passed" : "failed" };
  if (!read) return [whole];
  try {
    const checks = read();
    const explained = passed ? checks.length > 0 : checks.some((check) => check.status === "failed");
    if (explained) return checks;
    return [...checks, { ...whole, status: "failed", reason: "It stopped without a usable report" }];
  } catch (error: unknown) {
    return [{ ...whole, status: "failed", reason: `Unreadable report: ${String(error)}` }];
  }
}

async function check(layer: Layer): Promise<Check[]> {
  const { passed, output } = await run(layer.command);
  writeFileSync(`${FOLDER}/${layer.name}.log`, output);
  const checks = readChecks(layer, passed);
  const unexplained = checks.some((one) => one.status === "failed" && one.name === layer.name);
  if (unexplained) console.log(`\n${layer.name} failed:\n${output.trim()}`);
  return checks;
}

function summarise(label: string, checks: readonly Check[]) {
  const count = (status: Check["status"]) => checks.filter((one) => one.status === status).length;
  return { label, passed: count("passed"), failed: count("failed"), notRun: count("not run") };
}

const isWaiting = ({ group, reason }: Check) => group === "engine" && /Not built yet/.test(reason ?? "");

rmSync(FOLDER, { recursive: true, force: true });
mkdirSync(FOLDER);

async function checkTypesThenBrowser(): Promise<Check[]> {
  const types = await check({ name: "typecheck", command: ["bun", "run", "typecheck"] });
  const browser = await check({
    name: "playwright",
    command: ["bun", "run", "test:browser", "--reporter=line,json"],
    read: () => readPlaywright(PLAYWRIGHT_REPORT),
  });
  return [...types, ...browser];
}

const layers = await Promise.all([
  check({ name: "lint", command: ["bun", "run", "lint"] }),
  check({
    name: "vitest",
    command: ["bun", "run", "test", "--reporter=default", "--reporter=json", `--outputFile.json=${VITEST_REPORT}`],
    read: () => readVitest(VITEST_REPORT),
  }),
  checkTypesThenBrowser(),
]);

const checks = layers.flat();
const failed = checks.filter((one) => one.status === "failed");
const waiting = failed.filter(isWaiting);
const broken = failed.filter((one) => !isWaiting(one));

const rows = (["scaffold", "engine"] as const).flatMap((group) => {
  const inGroup = checks.filter((one) => one.group === group);
  return [...new Set(inGroup.map((one) => one.layer))].map((layer) =>
    summarise(`${group}: ${layer}`, inGroup.filter((one) => one.layer === layer)),
  );
});
rows.push({ label: "paid: orders", passed: 0, failed: 0, notRun: orders.length + heldOutOrders.length });
const total = rows.reduce(
  (sum, row) => ({
    label: "total",
    passed: sum.passed + row.passed,
    failed: sum.failed + row.failed,
    notRun: sum.notRun + row.notRun,
  }),
  { label: "total", passed: 0, failed: 0, notRun: 0 },
);

const print = (label: string, ...cells: readonly (string | number)[]) =>
  console.log(label.padEnd(22) + cells.map((cell) => String(cell).padStart(9)).join(""));

if (waiting.length > 0) {
  console.log("\nWaiting for phase 2, the engine is not built:");
  for (const one of waiting) console.log(`  - ${one.name}`);
}
if (broken.length > 0) {
  console.log("\nBroken:");
  for (const one of broken) console.log(`  - ${one.layer}: ${one.name}${one.reason ? `\n    ${one.reason}` : ""}`);
}
console.log("\n3 AM scorecard");
print("", "passed", "failed", "not run");
for (const row of [...rows, total]) print(row.label, row.passed, row.failed, row.notRun);
console.log(`\n${broken.length} broken, ${waiting.length} waiting for phase 2.`);
console.log(`Sarvam calls used: ${callsUsed()} of ${SARVAM_CALL_CAP}.`);

const scorecard = { sarvamCallsUsed: callsUsed(), broken: broken.length, waiting: waiting.length, total, rows, checks };
writeFileSync(`${FOLDER}/scorecard.json`, `${JSON.stringify(scorecard, null, 2)}\n`);
process.exitCode = failed.length > 0 ? 1 : 0;
