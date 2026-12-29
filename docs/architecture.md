# Architecture

The AI decides what the player meant. Our code decides what happens. That split keeps the story true.

```mermaid
flowchart LR
    You["You hold to talk"] --> Game["Our game server"]
    Game <--> Voice["Sarvam: hears and speaks"]
    Game <--> Brain["Brain: Sarvam 105B"]
    Game <--> Fake["Pretend server"]
    Game --> Mac["Selvam's Mac"]
    Game --> Save["Save points and scores"]
```

## One turn

```mermaid
sequenceDiagram
    participant You
    participant Game
    participant Brain
    participant Server as Pretend server
    You->>Game: "Delete the old logs"
    Game-->>You: Waiting line
    Game->>Brain: What did they mean?
    Brain-->>Game: delete_logs, keep 4 hours
    Game-->>You: "This can't be undone. Sure?"
    You->>Game: "Yes"
    Game->>Server: Delete, keeping 4 hours
    Server-->>Game: Disk at 55%
    Game-->>You: Mac shows it, Selvam says it
```

## Six parts with clear edges

| Part | Job | Never does |
|---|---|---|
| **Level facts** | One checked file per level: cause, clues, fixes, Karthik's and Divya's lines, the customers' notes, and a backup line in each language for everything Selvam can say | Hold code |
| **Game state** | One JSON object: language, disk, settings, waiting steps, talk, steps that ran, what the client was told, notes played, clock, score, outcome, turn number, and the call it was rewound from | Hold keys or audio |
| **Brain** | Turns words into a small form, and facts into a spoken line | Run anything or decide a win |
| **Pretend server** | Takes an action, returns the new state, command and output | Touch a real computer |
| **Voice** | Hears and speaks, given a key, language and voice | Save a key |
| **Store** | Loads and saves the state, lists a call's saves, counts usage | Accept an old or repeated turn |

The answer is fetched straight away, but shown at a person's speed. See [pace.md](pace.md).

The Mac only plays events the game sends: `heard`, `screen`, `line`, `state`, `review`, `ended`, `error`, plus `voice` and `waiting_lines` for sound. It holds no rules.

## The brain's form

The AI fills in blanks. Code writes the real command.

```json
{
  "steps": [{ "do": "turn_off_debug" }, { "do": "delete_logs", "keep_last_hours": 4 }],
  "say": "Debug off, clear logs"
}
```

- One order holds 1 to 3 steps, and they run in order. The first risky step pauses and keeps the rest waiting for the yes. A "no" drops them.
- A yes in the same breath as a delete does not count.
- The AI can't say yes for the player. Code reads the player's own words, and a waiting delete runs only when they clearly agree. A no, a question, something already done, other hours or anything unclear deletes nothing, and he asks again.
- "I don't care, just do it" is still a yes. "I don't care" alone is not, and neither is a yes about the database.
- He never asks the same question twice in a row. When the player agrees to a move, a zip or a rotation instead, he says in one line why that won't free space, then asks a plainer yes or no. After that a plain yes always works, even if the AI misread it.
- "Yes, but don't touch app.log" is a yes when he is keeping some hours. When he asked about every log, the question becomes the one about the old logs.
- An order to change the log level or edit `shop.conf` is debug logging off, even when the AI took it for a look at the file. A later step he won't do is refused, and the good steps still run.
- The same step twice in one order is done once. A yes when he asked nothing is dropped. If the whole order came back as a yes but the player said more, the brain is asked once more, with yes left out of the form.
- `wont_do` is for the database, a cache, the retries and anything else he can't do. It changes nothing. If the AI turns such an order into a delete, a release undo, debug off or a restart, code refuses that step.
- Code settles how many hours to keep from the player's own words: the time they said, 0 for everything, and the usual 4 for old logs or no number. The number the AI wrote is used only when the words are not clear.
- `ask_team` is a question for Divya or Karthik, and `tell_client` is what the client should hear. Both are answered before a delete is asked about, and neither can change the server. "Tell them we're clearing the logs" is not an order to clear them.
- `say` only repeats the order. It is never spoken, because it is written before anything has happened.
- `look_up` is the one command the AI writes itself. Code parses it and runs it only if every part is on a short list of read-only commands, inside just-bash, with limits on time and output. `ps`, `top`, `free`, `uptime`, `date` and `stat` are ours, built from the game state in the Linux layout, and `top` prints once. Everything else is refused in character, with what he can look at instead.

## Who speaks

Each fact comes with the person who says it. Code groups them, puts Selvam last while he waits for a yes, and keeps at most two people. The server sends the first line with the new state, then its sound, then the second line and its sound. The browser plays one at a time. Both sounds are made at the same moment, so the second is ready when the first ends.

A normal turn is still two AI calls at most: one form, and one line for Selvam.

## The spoken line

When he looks something up, he answers from what is on his screen. The line is written after the action ran, from facts our code supplies. Code then checks its numbers, its language and claims such as "I deleted it" against the game state. If anything is wrong, or he only says it is on the screen, the level's own line is used. Code works that line out from the output, so it always says something useful.

In tests, Sarvam 105B got a Tamil delete order wrong 6 times out of 6 when it wrote the command itself, and right every time when it filled in this form. See [sarvam.md](sarvam.md).

## The ending and Rewind

When a call is over, code reads its saves and sends one `review`: the report, the skills and the moments you can go back to. The browser only shows it.

To rewind, the browser sends the old call and the turn. The server copies the saves before that turn into a new call, marks it, and sends back the state and the last lines that were said, with their voices. The browser puts back the windows it was showing at that turn. The store still refuses old and repeated turns.

## Levels 2 and 3

Level 1 has its own engine, because its rules are about a disk. Every later level is one checked form of data, in `src/levels/level-2.ts` and `src/levels/level-3.ts`, played by the engine in `src/game/stories`. The form holds the facts, the steps with their screens and spoken lines, the hints, the report and the words on the ringing and ending screens. It holds no code, and a form that names an unknown step or fact is refused when it loads.

- `createCallDesk` picks the engine from the level in the saved state. Both send the same events and use the same store.
- The AI only picks names from the level's own list of steps. Code picks the result, and every spoken line comes from the form, so nothing is reworded.
- A step runs its first result whose conditions fit. That is how the same look shows something else after a fix.
- While the app is broken, the state also says its disk is full. The faces and the call screen already read that, so they need no second rule.

## Rules that keep it safe

- Risky actions wait for a yes. A "no" changes nothing.
- Each turn has a number, so a repeated or late turn applies once or not at all.
- Hanging up or holding to talk cancels the turn, and nothing it returns later is played. If the answer had already arrived, the screen jumps to its end. If not, the order is dropped.
- A yes typed before his question was shown is not sent.
- Game time passes only when code is given a number of minutes. Waiting for the AI is not counted.
- Scores are worked out on our server. The browser never sends one.
- Players' recordings are never kept online.

The engine was built in [phase 2](phases/2-engine.md). Voice and the Mac came in [phase 3](phases/3-selvams-call.md). Online saves and limits came in [phase 5](phases/5-public-link.md). It is tested by [the checks](verification.md).
