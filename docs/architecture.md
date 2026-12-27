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
| **Level facts** | One checked file per level: cause, clues, fixes, opening lines | Hold code |
| **Game state** | One JSON object: disk, settings, waiting question, talk, clock, score, turn number | Hold keys or audio |
| **Brain** | Turns words into a small form, and facts into a spoken line | Run anything or decide a win |
| **Pretend server** | Takes an action, returns the new state, command and output | Touch a real computer |
| **Voice** | Hears and speaks, given a key, language and voice | Save a key |
| **Store** | Loads and saves the state, counts usage | Accept an old or repeated turn |

The Mac only plays events the game sends: `heard`, `screen`, `line`, `state`, `ended`, `error`. It holds no rules.

## The brain's form

The AI fills in blanks. Code writes the real command.

```json
{ "do": "delete_logs", "keep_last_hours": 4, "say": "சரி, பழைய logs மட்டும்..." }
```

In tests, Sarvam 105B got a Tamil delete order wrong 6 times out of 6 when it wrote the command itself, and right every time when it filled in this form. See [sarvam.md](sarvam.md).

## Rules that keep it safe

- Risky actions wait for a yes. A "no" changes nothing.
- Each turn has a number, so a repeated or late turn applies once or not at all.
- Hanging up cancels the turn, and nothing it returns later is played.
- Scores are worked out on our server. The browser never sends one.
- A visitor's own key is passed through for that call, and never saved or logged.

Built in [phase 2](phases/2-engine.md), and tested by [the checks](verification.md).
