import { existsSync, readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { z } from "zod";

export type Check = {
  readonly group: "scaffold" | "engine";
  readonly layer: string;
  readonly name: string;
  readonly status: "passed" | "failed" | "not run";
  readonly reason?: string;
};

const vitestReport = z.object({
  testResults: z.array(
    z.object({
      name: z.string(),
      status: z.string(),
      message: z.string(),
      assertionResults: z.array(
        z.object({
          ancestorTitles: z.array(z.string()),
          title: z.string(),
          status: z.string(),
          failureMessages: z.array(z.string()).nullable(),
        }),
      ),
    }),
  ),
});

const playwrightSpec = z.object({
  title: z.string(),
  tests: z.array(
    z.object({
      status: z.enum(["expected", "unexpected", "flaky", "skipped"]),
      results: z.array(z.object({ error: z.object({ message: z.string().optional() }).optional() })),
    }),
  ),
});

const playwrightSuite = z.object({
  title: z.string(),
  specs: z.array(playwrightSpec),
  get suites() {
    return z.array(playwrightSuite).optional();
  },
});

const playwrightReport = z.object({ suites: z.array(playwrightSuite) });

const firstLine = (text = "") => text.trim().split("\n")[0];

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));

export function readVitest(path: string): Check[] {
  if (!existsSync(path)) return [];
  return vitestReport.parse(readJson(path)).testResults.flatMap((file): Check[] => {
    const layer = basename(dirname(file.name));
    if (file.status === "failed" && !file.assertionResults.some((result) => result.status === "failed")) {
      const reason = firstLine(file.message);
      return [{ group: "scaffold", layer, name: `${basename(file.name)} did not load`, status: "failed", reason }];
    }
    return file.assertionResults.map((result) => ({
      group: result.ancestorTitles[0] === "engine" ? "engine" : "scaffold",
      layer,
      name: result.title,
      status: result.status === "passed" || result.status === "failed" ? result.status : "not run",
      reason: firstLine(result.failureMessages?.[0]),
    }));
  });
}

type Group = Check["group"];
type GroupedSpec = z.infer<typeof playwrightSpec> & { readonly group: Group };

function specsIn(suite: z.infer<typeof playwrightSuite>, parent: Group = "scaffold"): GroupedSpec[] {
  const group = suite.title === "engine" ? "engine" : parent;
  return [...suite.specs.map((spec) => ({ ...spec, group })), ...(suite.suites ?? []).flatMap((inner) => specsIn(inner, group))];
}

const playwrightStatus = { expected: "passed", unexpected: "failed", flaky: "failed", skipped: "not run" } as const;

export function readPlaywright(path: string): Check[] {
  if (!existsSync(path)) return [];
  return playwrightReport
    .parse(readJson(path))
    .suites.flatMap((suite) => specsIn(suite))
    .flatMap((spec) =>
      spec.tests.map((run) => ({
        group: spec.group,
        layer: "browser",
        name: spec.title,
        status: playwrightStatus[run.status],
        reason: firstLine(run.results.at(-1)?.error?.message),
      })),
    );
}
