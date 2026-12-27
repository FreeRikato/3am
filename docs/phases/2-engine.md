# Phase 2: Engine

**Goal:** type any order, and the right thing happens.

**Tech:** Next.js, zod, just-bash, Sarvam 105B.

```mermaid
flowchart LR
    Say["Turn off debug logging"] --> Brain["Brain fills a form"]
    Brain --> Rules["Our rules check it"]
    Rules --> Fake["Pretend server changes"]
    Fake --> Save["Save point"]
```

## How

1. Start from the [level 1 facts](../level-1.md#facts) already in `src/levels/level-1.ts`.
2. Build the rules: the growing disk, the two ways to win, and the yes before risky steps.
3. Set up just-bash with our own `df`, `sudo`, `ssh`, restart and delete by age.
4. Put the brain behind one function that always returns the form.
5. Save the state after every turn, with a turn number.
6. Try just-bash on Vercel early, since it is untested there. Going online needs the owner's yes, so this is still to do.

## Done when

- The rules, pretend server and level checks all pass.
- Orders are understood at the target rate.
- Fake players can win, lose and get to the second call by text.

Before: [1. Checks](1-checks.md). Next: [3. Selvam's call](3-selvams-call.md)
