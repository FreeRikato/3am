# Game features

## Hints

One setting for the whole team.

- **On:** on every turn, a line beside "Your turn" says in plain words what is going on, and gives one sentence to say next, in the player's language. Saying only those sentences wins the call. After about 30 quiet seconds, a teammate also suggests a next step.
- **Off:** they answer only when asked, and the player earns a bonus.

## Stars and score

Code works out the score, never the AI. The clock pauses while the AI is thinking, so a slow reply does not cost points.

| Stars | Meaning in level 1 |
|---|---|
| None | You hung up while nobody could order, or the disk filled up again |
| ⭐ | You hung up with orders flowing, but the cause is still there |
| ⭐⭐ | You fixed the cause |
| ⭐⭐⭐ | You fixed the cause, and nothing important was lost. Deleting every log loses something important |

| Points | Value |
|---|---|
| Each star | 20,000 |
| Cause fixed in the first call | 7,000 |
| Hints off | 3,000 |
| Each order saved | 10 |

Every call is scored over the same two hours of the night, from 2:47 AM. Orders come in at about 5 a minute while the shop works. If the cause is fixed, they keep counting to the end of the two hours. If you hang up with the cause still there, they count only until the disk would fill again. So a quicker fix scores more, waiting never helps, and more stars always beat fewer. A lost call scores nothing.

Two hours of orders are worth 6,000 at most. So a win in the first call always beats a win in the second with the same stars and hints, and all the extras together still fit under one star. The point values are a starting guess and get tuned with fake players. The ending always says exactly what the next star needs: "Debug logging is still on. One star left."

## Rewind

Not a recording. The game saves itself after every turn, and the ending shows those moments as a timeline. Pick one and the call goes on live from just before it, in either call.

- After a loss, code points at the turn that hurt most: the hang up, or the turn that cleared the space with the cause still on.
- Going back starts a new call with a copy of the saves before that turn. The old call and its saves stay as they were.
- The new call is marked as rewound for good, even when it is rewound again. Its ending says "You used Rewind, so this score is just for you." There is no leaderboard yet, and a marked call must never count on one.

## Skill card

Tracks four habits in the call that just ended. Each shows "Yes", "Not this time" or "No chance yet".

| Habit | Yes when |
|---|---|
| Look before touching | The first step was a look, not a change |
| Ask what changed | He saw the debug setting while it was on, or opened the release history |
| Fix safely | Something was changed, and not every log was deleted |
| Explain clearly | You told Karthik what broke, what was done and whether it is over, and all of it was true |

Nothing is kept between calls.

### Karthik's question

"What do I tell the client?" He asks once in a game, after you have looked at two things, or after the first look in the second call. He never asks while Selvam waits for a yes, or when the disk is nearly full again.

The AI fills in three blanks from your sentence, and code compares them with the real state. Saying it is fixed when it isn't counts against the skill, even if you correct it later. Your answer takes no game time. If you ignore him, only this skill shows "Not this time". You can also tell him without being asked.

## Morning report

Built by code from what happened: how long the fix took, what broke, what you did well, what you missed, and one thing to do next time. The sentences are in the level file. Code picks each one, and only when the saved state shows it.

## Choices come back

Delete every log in the first call, and the client wants to see one in the second. Tell Karthik it is fixed too early, and he repeats it to the client, then has to take it back. The lines are in [level-1.md](level-1.md#what-the-second-call-remembers).

## Customer voice notes

Ask "what are customers saying?" and Divya plays a message, then says what it means. If you ask what they see, she offers one, once. Each holds a real clue.

| Language | Clue |
|---|---|
| Telugu | Pay has failed since about half past two |
| Bengali | The cart is still there, only the order fails |
| Marathi | The app keeps trying again by itself |

They were recorded once with [Bulbul v3](sarvam.md) and checked by speech to text. The files are in `src/levels/notes`, about 77 KB in all. `bun run record:notes` makes any that are missing.

## Hiding the wait

While the AI works, something real happens on the call:

- a short saved line, such as "ஒரு நிமிஷம், பாக்குறேன்". Whoever just asked you something says it, otherwise Selvam
- Selvam starts typing, or a message pops up on his Mac
- in a long wait, one line from Karthik or Divya, or Selvam saying he is restarting it. See [pace.md](pace.md)
- at most twice a call, he posts one line in the team chat after a real finding

A waiting line never gives away a result and never repeats back to back.
