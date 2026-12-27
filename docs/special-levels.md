# Special levels

## Tonight's crash

One crash a day, the same for everyone, like a daily coding problem. The levels are written and checked ahead of time, and the date in India picks which one plays. No scheduler is needed.

- It has its own leaderboard.
- Playing it keeps a streak. A free "freeze" covers a missed day, because losing a long streak makes people quit.

## Challenge a friend

A link that opens the same crash with your score to beat: "I fixed this in 4 minutes. Your phone is ringing."

## Surprise me

The AI fills in our level form while you play, so there is no wait. It picks from parts we already have and never writes commands or screens.

```mermaid
flowchart LR
    Write["AI fills in a level form"] --> Check["Level check"]
    Check -->|"passes"| Ready["Ready to ring"]
    Check -->|"fails once"| Write
    Check -->|"fails again"| Hand["Use a handmade level"]
```

## Bring your own outage

Paste a write-up of a real crash, and it becomes a level through the same form and the same check. Link to public write-ups instead of copying their text.

See [the level check](verification.md#5-level-check) for what "passes" means.
