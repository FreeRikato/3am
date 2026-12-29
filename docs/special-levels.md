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

Paste up to 1,500 characters about a real crash, and it becomes a level through the same form and the same check. The pasted text goes to the AI as data and is not kept. The screen says not to paste secrets.

## How a level is made

- The AI (Sarvam 105B) fills a small form: the cause, three looks, a tempting fix and a real fix. Code turns it into a level, and picks every command.
- The level is used only if its own hints win it, in the first call and after a second call.
- After two bad forms, the player gets a handmade level and is told so.
- Made levels speak Tamil, Hindi or English. They have no leaderboard, challenge link or share button.
- Online, each person can make one a day, and the cost comes out of the shared daily money.

See [the level check](verification.md#5-level-check) for what "passes" means.
