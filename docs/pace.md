# Pace

Selvam is a tired person at a desk, so nothing he does is instant. The real answer is fetched straight away, and the browser plays it out in human steps. Sarvam's own delay hides inside those steps.

```mermaid
flowchart LR
    Breath --> Line["Waiting line"] --> Pointer["Pointer, window"] --> Type["Types, Enter"] --> Runs["Command runs"] --> Reads["Reads it"] --> Answers
```

## How long he takes

From letting go of the button until he starts the real answer:

| Job | Target |
|---|---|
| Only talking, or Karthik or Divya answering | under 1.5 s, or as soon as the answer is ready |
| A quick look | 3 to 4 s |
| The same look again | about 2 s |
| Restart, or debug logging off | 4 to 5 s |
| Deleting logs | 5 to 6 s, with the disk dropping in steps |
| Several steps in one order | in order, each quicker, 8 s at most |

If the answer comes late he hurries, and adds about a second of his own.

## Rules

- Something is heard or moving at least once a second.
- Holding to talk or hanging up cuts everything at once, and the screen jumps to its end.
- He types short commands, with a rare typo, and fills in paths with Tab. He pastes the start of a long one, and gets an old one back with the up arrow.
- Every number in the disk drop comes from code. The terminal, an open graph and his words agree.
- In a long wait Karthik or Divya may say one recorded line, once in a call each. Divya's is only said while nobody can order, and neither is said while a question waits.
- The same call and turn always play the same way. Two calls differ.
- With reduced motion the pointer is hidden and commands appear whole. Short pauses stay.
- In a background tab he keeps to the clock, not to the number of steps.

## Change the feel

All the times are in one table, `src/components/call/pace.ts`, in milliseconds. A pair is the least and the most, and he picks something in between.

| Name | What it changes |
|---|---|
| `realAnswerAt` | When he answers, for each kind of job. The steps stretch or shrink to fit |
| `breathBeforeWaitingLine` | How soon he makes a sound |
| `key`, `typoChance` | Typing speed and typos |
| `commandRuns`, `eachDiskDrop`, `reads` | Waiting for a command, the disk drop, and reading |
| `teamLineChance` | How often Karthik or Divya speak in a long wait |
| `keyVolume` | Key sounds, which are made in the browser |

## Measured

In a real browser, with pretend voices and an instant answer:

| Turn | Answer |
|---|---|
| "What does df do?" | 0.6 s |
| "Divya, are any orders coming in?" | 0.8 s |
| "How full is the disk?" | 3.5 s |
| The same again | 2.0 s |
| "What's taking up the space?" | 3.7 s |
| "Any errors?" | 3.7 s |
| "Show me the shop page" | 3.5 s |
| "Restart it" | 4.6 s |
| "Turn off debug logging" | 4.5 s |
| "Yes" to a delete | 5.6 s |
| An answer that takes 3 s | 4.2 s |
| An answer that takes 8 s | 9.2 s |

The longest time with nothing heard or moving was 0.7 s.
