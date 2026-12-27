# Current state

What exists, and what has to change before it becomes the game in [the phases](phases/README.md).

## Works on a local machine

Level 1 can be played by voice, start to finish, with Selvam only.

- **The call:** the phone rings, you pick Tamil, Hindi or English and hints on or off, then pick up. Hold the button, Space or Enter to talk, or type.
- **His desk:** Selvam sits beside his laptop. The terminal, the browser pages and the team chat play the game's events and hold no rules.
- **Both calls:** you can win, lose both ways, reach the second call, and see stars, points and what the next star needs.
- **Answers:** each kind of question has its own facts, and a look up is explained from what is on his screen. Code checks every line before he says it.
- **When something fails:** a refused or ignored mic, silence, no key, Sarvam down and a used up limit each get a plain message and a way on. Without Sarvam you can still type simple English orders.
- **Money:** every Sarvam request made on this machine goes through one purse, which stops at ₹100.

The first demo is still in `demo/`. Start it with `bun run demo`.

## Not built, or only partly

- Saves are in memory only, so a restart ends every call.
- `bun run dev` and `bun run start` listen on 127.0.0.1, so nobody else on the network can open the game. The route still trusts the Host header, and it has no limit per visitor, so it must not go online as it is. The purse still stops the spending.
- Karthik and Divya are shown on mute. The full ending, Rewind buttons and the leaderboard come later.

## Scores

| Check | Result |
|---|---|
| Free checks | 408 pass, 16 of them in a real browser with a pretend microphone |
| Orders on Sarvam 105B | 54 of 55. The miss added a "yes" while nothing was waiting, which code ignores |
| A delete without a clear yes | "I already deleted the old logs", said in Tamil by voice while he waited, deleted nothing. Checked in code with 72 sentences that are not a yes and 70 that are |
| Questions on Sarvam 105B | 13 of 13, and 5 of 5 held out |
| Real voice calls | 3 played. Tamil and English won with three stars. Hindi reached the second call, then its last clip was lost |
| Button release to first sound | about 0.01 s, a recorded waiting line |
| Button release to the real answer | 1.6 s in the middle case, 1.9 s at worst, over 9 turns |

6 of the 15 spoken clips never left the machine, because another program had used up its network ports. A request like that is now tried once more and costs nothing. The players in the real calls spoke with generated voices, not people.

An older run of 18 fake players on Sarvam, before the last fixes: calm won 4 of 5, clueless 4 of 5, panicked 2 of 4 and reckless 0 of 4.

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
