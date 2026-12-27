# Phase 1: Checks

**Goal:** the build can prove itself, so nobody has to test every change by hand.

**Tech:** Bun, Next.js, TypeScript, zod, Vitest, Playwright.

## How

1. Start the Next.js project beside the working demo in `demo/`, and leave the demo running until phase 3 replaces it.
2. Write the shapes everything shares: level facts, game state, the brain's form and the events. See [architecture.md](../architecture.md).
3. Turn the [known problems](../current-state.md#known-problems) and the must-pass list into checks that fail today.
4. Write the list of orders in Tamil, Hindi, English and mixes. Set some aside that are never used for tuning.
5. Add `bun run verify`, which runs the free checks, and a separate command for the ones that spend credits.
6. Print the scorecard and save the first result as the starting line.

## Done when

- One command prints a scorecard.
- Each check has been seen failing for the right reason.
- A deliberately broken rule turns the scorecard red.

Next: [2. Engine](2-engine.md)
