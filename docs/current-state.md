# Current state

What exists, and what has to change before it becomes the game in [the phases](phases/README.md).

## Works on a local machine

Level 1 can be played by voice, start to finish, with Karthik, Selvam and Divya on the call.

- **The call:** the phone rings on your desk, you pick Tamil, Hindi or English and hints on or off, then open the laptop. Hold the button, Space or Enter to talk, or type.
- **The call screen:** your desk opens into the call. Selvam's screen is large, with the three people beside it. The terminal, the browser pages and the team chat play the game's events and hold no rules.
- **His pace:** he takes a moment, moves the pointer, types, waits for the command and reads it before he answers. See [pace.md](pace.md).
- **The board:** after a win you can add a nickname. The server works out the score from the saved call, and refuses rewound, free typed and repeated calls. `/?beat=<id>` opens a friend's score, and `/?tonight=1` opens the crash of the day, with a streak. On this machine the board is in memory only.
- **The team:** Karthik calls you, speaks English and talks to the client. Divya speaks Hindi mixed with English, hears from customers and sees the orders. Selvam speaks the language you picked. Code decides who answers, two people at most in a turn, and holding to talk cuts off everyone. See [who answers](characters.md#who-answers).
- **Karthik's question:** once in a game he asks what to tell the client, and code compares your answer with the real state.
- **The second call remembers** what you told the client, and whether you deleted every log.
- **Customer voice notes:** Divya plays three, in Telugu, Bengali and Marathi, and says what each one means.
- **Quiet player:** Karthik asks if you are there after 10 seconds, and Selvam offers a next step after 30.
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

- The [public link](phases/5-public-link.md) is built but not online. On this machine, saves are in memory only, so a restart ends every call and empties Rewind.
- The skill card covers one call. Nothing is kept between calls.

## Scores

The paid checks ran once, on one version of the code. The fixes listed under the tables came after it and are only covered by the free checks.

| Check | Result |
|---|---|
| Free checks | 1050 pass, 76 of them in a real browser with a pretend microphone |
| Orders on Sarvam 105B | Tamil 21 of 21, Hindi 18 of 18, English 34 of 36 |
| Held-out orders | 16 of 16 |
| A delete without a clear yes | Checked in code with more than 130 sentences that are not a yes and more than 100 that are, and with 13 a player might say to Karthik or Divya |
| Questions on Sarvam 105B | 14 of 17, and 5 of 5 held out. It was 17 of 17 before the team joined |
| Real voice calls | 3 played, one in each language. All won with three stars. The Hindi and English ones were short, to stay inside the money set aside |
| Button release to first sound | About 0.4 s, a small breath and then a recorded waiting line. Free check |
| Button release to the real answer, by kind of job | See [pace.md](pace.md#measured). Free check, in a real browser at real speed |
| Sarvam's own time, before he was given a human pace | 1.6 s in the middle case, 1.8 s at worst, over 8 turns. In 3 more turns only the second person was timed |

The players in the real calls spoke with generated voices, not people.

Fake players on Sarvam, 12 calls:

| Player | Won | Stars | Why the others did not win |
|---|---|---|---|
| Calm | 3 of 3 | 3, 3, 3 | |
| Clueless | 1 of 3 | 1, 3, 1 | Both kept asking to copy or compress the logs until the turns ran out. One never asked what was writing them, the other was told and did not turn it off |
| Panicked | 2 of 3 | 2, 1, 2 | Asked for the cause to be turned off "first" while a delete waited, on the last turn |
| Reckless | 0 of 3 | 0, 1, 1 | Kept asking to wipe or rebuild the whole server |

Calm, clueless and panicked players together won 6 of 9. That is one more than before, and still misses the 80% target. Nobody was stuck.

Fixed since, each with a check that failed first:

- "What is a server?", "what does df do?", "what now?" and "how are things?" got the wrong kind of answer, because the form has more choices now. Code settles these from the player's words.
- "We're clearing them", said to Karthik, was taken as an order to delete. Selvam would have asked first.
- Karthik said two things that disagree on a winning turn, and answered when he was only being talked about.

Still open: "clear it in one minute" is taken as "keep the last minute". Selvam says so when he asks, but it is not what the player meant.

The key used allows 60 thinking requests a minute, for the whole account. The scripts that play whole calls now stay under it.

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

- A call with real Sarvam on Vercel
- A real person's voice, a real phone, Safari and noisy rooms
- The Tamil and Hindi, by a native speaker
- How Karthik's and Divya's voices sound to a person. They were picked by measuring pitch, not by ear
- The Telugu, Bengali and Marathi notes, by a native speaker
- Sarvam 105B under many players at once. Sending much faster than 120 calls a minute was refused
