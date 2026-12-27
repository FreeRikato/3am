# Verification

The checks are built before the game, so the build can prove itself without someone testing it by hand. One command, `bun run verify`, prints a scorecard. `verify:paid` for orders, `verify:questions`, `verify:calls` for whole voice calls and `verify:players` are kept apart, because they spend credits. They need `SARVAM_API_KEY`.

Every Sarvam request made on this machine, from a script, the app or the demo, goes through one purse in `~/.3am`. The cost is worked out before the request, with tax, and nothing is sent once ₹100 is used up. Voice lines and heard clips are saved there and never paid for twice.

```mermaid
flowchart LR
    Change["Make one change"] --> Run["Run the checks"]
    Run --> Gate{"All must-pass checks green?"}
    Gate -->|"No"| Undo["Undo or fix"]
    Gate -->|"Yes"| Better{"Score better?"}
    Better -->|"Yes"| Keep["Keep it, save the new score"]
    Better -->|"No"| Undo
    Keep --> Change
    Undo --> Change
```

## Must pass, every time

One failure stops the work, whatever the scores say.

- Nothing risky runs without a yes, and "don't delete" never deletes.
- A yes said to Karthik or Divya never deletes.
- At most two people speak in a turn, and Selvam's question is always the last thing said.
- Deleting logs alone never counts as the full fix.
- A command written by the AI never changes anything, and never reaches a real file, network or shell.
- Turning debug logging off and clearing the logs always wins.
- A number spoken by a teammate matches the game state.
- A repeated or late turn never applies twice.
- No key appears in a page, log, save or event.
- The usage cap stops extra calls.

## Scores to climb

| Score | First target |
|---|---|
| Orders understood, per language | 95% |
| Replies that add a fact the game doesn't have | 0 |
| Release of the button to first sound | under 1 second |
| Release of the button to the real answer | the time for its kind of job in [pace.md](pace.md) |
| Longest time with nothing heard or moving | 1 second |
| Sensible fake players who win | 80% |
| Reckless fake players who get three stars | 0 |
| Fake players stuck for 3 turns or more | under 10% |

The targets are first guesses. Raise one once it is met, and never lower one to make a build pass.

## The layers

Quick and free first, so most mistakes are caught before any credits are spent. Vitest runs through `bun run test`. Plain `bun test` starts a different runner.

### 1. Rules
Plain code tests of wins, losses, stars, the growing disk, Rewind and repeated turns. Free, and run on every change. **Tool:** Vitest.

### 2. Pretend server
Every action gives the right output, and every window agrees: the terminal, the graph and the game state show the same disk. Free, and run on every change. **Tool:** Vitest with just-bash.

### 3. Understanding
A list of real orders in Tamil, Hindi, English and mixes, each with the action it must give. It includes traps such as "don't delete" and "what would happen if we deleted it?" It runs several times, because answers vary.

A set of recorded clips goes through the real speech to text, with pauses and background noise.

### 4. Fake players
An AI plays whole calls by text as a calm, panicked, clueless or reckless person, at least five times each. Code reads the final state to decide who won, so no AI marks its own work. A second check compares every spoken reply with the facts.

### 5. Level check
Proves a level is fair before anyone plays it:

1. The form is complete and uses only known parts.
2. The app really is broken at the start.
3. Each clue can be found.
4. The real fix works.
5. The tempting wrong fix does not win.
6. The opening does not give away the cause.

### 6. In the browser
A real browser with a pretend microphone rings, picks up, plays, wins, loses, rewinds, and hangs up halfway through a reply. It takes screenshots of every screen on laptop and phone sizes, saves them in `.verify/screens`, and fails on any page error. It plays whole calls in three languages at four window sizes, and fails if anything but the words moves by more than a pixel, or if the longest real line does not fit. It also times every kind of job at real speed, looks for silent and still gaps, and cuts in at each step of a turn. The pretend voice and brain cost nothing. **Tool:** Playwright.

### 7. Public link
Works in a private window with no key, stops at the cap, survives a restart in the middle of a call, and keeps keys out of logs.

## Rules for climbing honestly

- Change one thing at a time, and compare with the last kept score.
- Keep a separate set of orders that is never used for tuning. If the main score rises and this one falls, the change is not an improvement.
- Every bug found becomes a check first, then gets fixed.
- Never loosen, skip or delete a check to go green.
- A fresh reviewer who did not write the code looks at each finished phase.
- Save the scorecard with every phase, including what failed or was not run.

## What it can't judge

Whether a voice sounds natural, a joke lands or the call feels tense. Those need a person's ear, and nothing here should claim otherwise.

Built in [phase 1](phases/1-checks.md).
