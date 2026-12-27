# Current state

What exists, and what has to change before it becomes the game in [the phases](phases/README.md).

## Works on a local machine

The demo, in `demo/`. Start it with `bun run demo`.

- The phone rings, you pick up, hold to talk or type, and hang up.
- Selvam hears you, does one of five jobs, and answers in Tamil and English in about 1.5 to 2 seconds.

## Scaffold only

- The new app is one dark page that says "2:46 AM".
- `src/game/shapes/` holds the level facts, game state, brain's form and events. `src/levels/` holds level 1.
- The brain, pretend server and voice have an interface and a fake. The rules have only their functions. Calling a real one throws "Not built yet".
- The save slot works, in memory only. Rewind loads an earlier save and plays on as a new call.
- `bun run verify` is the starting line: 25 checks pass, 17 wait for [phase 2](phases/2-engine.md), and 40 orders wait for the brain. The Tamil and Hindi orders still need a native speaker's check.

## Preview only

- Selvam's Mac, with its browser and terminal. It plays a fixed sequence and is not connected to the game or in this repo yet.

## Keep, change, replace

| Piece | Plan |
|---|---|
| Prompts, opening and backup lines | Keep the words, move them into the level facts |
| Hearing and speaking | Keep, but take the key, language and voice as inputs |
| Ringing, dark room, hold to talk | Keep how it feels, move into React |
| Mac windows, dock and shop page | Move in, and let the game drive them |
| Fixed command outputs | Replace with the pretend server |
| Calls kept in memory | Replace with saves |

## Known problems

Each one becomes a [check](verification.md) before it is fixed. Numbers 1 to 3 have one now, and 7 has one for the save slot. The rest need the phase that builds them.

1. Debug logging, the real cause, can't be turned off.
2. "Delete everything" deletes at once, with no question first.
3. Deleting old logs alone counts as the full fix.
4. A restart of the server ends every call.
5. There is no limit on use, so it is not ready to be public.
6. Speech is always treated as Tamil, so Hindi comes back in Tamil script.
7. Two turns sent at once can both run.
8. Hanging up does not stop work already started.
9. If the mic question is ignored, pick up looks frozen.
10. The fact check catches wrong numbers, but not invented events.
11. The talk button can't be used with Enter, and subtitles are not read out by screen readers.

## Not tested yet

- Running just-bash on Vercel
- Phones, Safari and noisy rooms
- Karthik or Divya on a call
- Sarvam 105B under many players at once
