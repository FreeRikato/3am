# Current state

What exists, and what has to change before it becomes the game in [the phases](phases/README.md).

## Works on a local machine

The demo, in `demo/`. Start it with `bun run demo`.

- The phone rings, you pick up, hold to talk or type, and hang up.
- Selvam hears you, does one of five jobs, and answers in Tamil and English in about 1.5 to 2 seconds.

## The engine, by text only

Level 1 can be played by typing, with `bun run play`. You can win, lose, and reach the second call.

- **Rules:** the growing disk, both ways to win, both ways to lose, stars, points, and "Sure?" before every delete.
- **Pretend server:** the terminal, graph, shop page and release history are all built from the game state, so they agree.
- **Brain:** Sarvam 105B turns words into steps and writes Selvam's line. Code checks the line before it is used. The free brain knows simple English orders and costs nothing.
- **Route:** `POST /api/turn` takes typed text and returns the events. It answers only on this machine, and it has no rate limit yet, so it must not go online as it is.
- **Saves:** in memory only, so a restart ends every call. Rewind loads an earlier save and plays on as a new call.
- **Page:** the app itself is still one dark page that says "2:46 AM".

### Scores

| Check | Result |
|---|---|
| Free checks | 199 pass |
| Orders on Sarvam 105B | 55 of 55, up from 48 of 52. Median 0.14 s |
| Held-out orders | 16 of 16 at the start and at the end |
| Fake players who won | Calm 4 of 5, clueless 4 of 5, panicked 2 of 4, reckless 0 of 4 |

The fake players used up an older limit of 1,500 calls, so 2 of the 20 games were not finished. They were stopped after 11 orders, or when the calls ran out. 13 were played before the last engine fixes, and those fixes have only been checked for free. The order lists are small, and the Tamil and Hindi in them, and in Selvam's lines, still need a native speaker's check.

## Preview only

- Selvam's Mac, with its browser and terminal. It plays a fixed sequence and is not connected to the game or in this repo yet.

## Keep, change, replace

| Piece | Plan |
|---|---|
| Prompts, opening and backup lines | Keep the words, move them into the level facts |
| Hearing and speaking | Keep, but take the key, language and voice as inputs |
| Ringing, dark room, hold to talk | Keep how it feels, move into React |
| Mac windows, dock and shop page | Move in, and let the game drive them |
| Fixed command outputs | Replaced by the pretend server |
| Calls kept in memory | Replace with saves |

## Known problems

Each one becomes a [check](verification.md) before it is fixed. They describe the demo. The engine already fixes 1, 2, 3 and 7. It fixes part of 10: numbers and the most likely false claims are caught, but not every invention.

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
- Sarvam 105B under many players at once. Sending much faster than 120 calls a minute was refused
