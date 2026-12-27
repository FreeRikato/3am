# Phase 4: Team and ending

**Goal:** a full story that makes you want to retry.

**Built so far:** the morning report, three of the four skills, and Rewind. **Not built:** Karthik and Divya's voices, who answers, choices that come back, customer voice notes, the fourth skill, and skills kept across calls.

**Tech:** Bulbul voices, Magic UI for the score, our own save points.

```mermaid
flowchart TD
    A["2:47 AM: disk full"] --> B{"What did you fix?"}
    B -->|"Only deleted logs"| C["3:34 AM: phone rings again"]
    B -->|"Logs and debug setting"| D["Stars, skill card, report"]
    C --> D
    D -->|"Rewind"| B
```

## How

1. Give Karthik and Divya their own voices, languages and jobs. See [characters.md](../characters.md).
2. Decide in code who should answer, so they don't talk over each other.
3. Add the second call and the choices that come back in it.
4. Record the customer voice notes.
5. Build the ending: stars, score, what the next star needs, skill card and report.
6. Add [Rewind](../game-features.md#rewind) on top of the save points.

## Done when

- Every path in the diagram is played by the browser check.
- A reckless fake player never gets three stars, and a careful one can.
- After a loss, the right turn is named, and Rewind goes on live from it.
- No reply adds a fact the game doesn't have.

Before: [3. Selvam's call](3-selvams-call.md). Next: [5. Public link](5-public-link.md)
