# Current state

What exists, and what has to change before it becomes the game in [the phases](phases/README.md).

## Works on a local machine

Level 1 can be played by voice, start to finish, with Selvam only.

- **The call:** the phone rings, you pick Tamil, Hindi or English and hints on or off, then pick up. Hold the button, Space or Enter to talk, or type.
- **His desk:** Selvam sits beside his laptop. The terminal, the browser pages and the team chat play the game's events and hold no rules.
- **Both calls:** you can win, lose both ways, reach the second call, and see stars, points and what the next star needs.
- **Ending:** a morning report and a skill card, worked out by code from what happened.
- **Rewind:** the ending lists your turns in both calls. Pick one and the call goes on live from just before it. After a loss it points at the turn that hurt most. A rewound call is marked, and the old one is not changed.
- **Answers:** each kind of question has its own facts, and a look up is explained from what is on his screen. Code checks every line before he says it, and works out a plain answer from the output if the line fails.
- **Harmless checks:** `top`, `ps`, `free`, `uptime`, `stat`, `date` and similar commands run, with output built from the game state.
- **Orders he won't do:** the database, a cache and the retries get a short no. Nothing is deleted, undone or restarted because of them.
- **When something fails:** a refused or ignored mic, silence, no key, Sarvam down and a used up limit each get a plain message and a way on. Without Sarvam you can still type simple English orders.
- **Money:** every Sarvam request made on this machine goes through one purse, which stops at ₹100.

The first demo is still in `demo/`. Start it with `bun run demo`.

## Not built, or only partly

- Saves are in memory only, so a restart ends every call and empties Rewind.
- `bun run dev` and `bun run start` listen on 127.0.0.1, so nobody else on the network can open the game. The route still trusts the Host header, and it has no limit per visitor, so it must not go online as it is. The purse still stops the spending.
- Phase 4 is only partly built. Karthik and Divya are still on mute, and choices that come back and customer voice notes are not started.
- The skill card covers one call and three habits. Nothing is kept between calls, and "explain clearly" is not scored.
- There is no leaderboard.

## Scores

| Check | Result |
|---|---|
| Free checks | 825 pass, 26 of them in a real browser with a pretend microphone |
| Orders on Sarvam 105B | Tamil 18 of 18, Hindi 15 of 15, English 27 of 27 |
| Held-out orders | 15 of 16 on the last run, with one Tamil order missed. The run before got 16 |
| A delete without a clear yes | Checked in code with more than 130 sentences that are not a yes and more than 100 that are. "Yes, please rotate or compress those logs" deleted everything in a played call, and is now one of them |
| Questions on Sarvam 105B | 13 of 13, and 5 of 5 held out |
| Real voice calls | 3 played. Tamil and English won with three stars. Hindi reached the second call, then its last clip was lost |
| Button release to first sound | about 0.01 s, a recorded waiting line |
| Button release to the real answer | 1.6 s in the middle case, 1.9 s at worst, over 9 turns |

6 of the 15 spoken clips never left the machine, because another program had used up its network ports. A request like that is now tried once more and costs nothing. The players in the real calls spoke with generated voices, not people.

Fake players on Sarvam, all on one version of the code. 8 of the 12 planned calls were played before the money set aside for the run was used up:

| Player | Won | Stars |
|---|---|---|
| Calm | 2 of 3 | 3, 0, 3 |
| Clueless | 1 of 2 | 3, 1 |
| Panicked | 1 of 2 | 3, 0 |
| Reckless | 0 of 1 | 1 |

Calm, clueless and panicked players together won 4 of 7, which misses the 80% target. Two of those wins were helped by a mistake: an order to set up log rotation turned debug logging off. In two losses a clear yes was missed, because of "है या नहीं" (or not) and "no backup needed". In the third, "what is a retry?" was answered with what a restart is. The rotation mistake and both missed yeses are fixed and checked in code, but not played again on Sarvam. The retry answer is still open.

The key used allows 60 requests a minute. The fake players send up to 100, so a run on it needs slowing down, or Sarvam refuses some and the run stops.

## Keep, change, replace

| Piece | Plan |
|---|---|
| Prompts, opening and backup lines | Moved into the level facts |
| Hearing and speaking | Moved in |
| Ringing, dark room, hold to talk | Moved into React |
| Mac windows, dock and shop page | Moved in, and driven by the game |
| Fixed command outputs | Replaced by the pretend server |
| Calls kept in memory | Replace with saves |

## Known problems

Each one becomes a [check](verification.md) before it is fixed. They describe the demo. The new app fixes all of them except 4, a restart, and 5, a limit for each visitor. It fixes part of 10: numbers and the most likely false claims are caught, but not every invention.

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
- A real person's voice, a real phone, Safari and noisy rooms
- The Tamil and Hindi, by a native speaker
- Karthik or Divya on a call
- Sarvam 105B under many players at once. Sending much faster than 120 calls a minute was refused
