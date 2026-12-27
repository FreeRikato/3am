# Characters

Names are placeholders and can still change.

| Person | Language | Role on the call |
|---|---|---|
| Karthik | English, always | Calls you, and talks to the client. Answers about the client, time and updates |
| Selvam | The language you picked | Shares his screen, checks and fixes things. Answers about the server and the screen |
| Divya | Hindi mixed with English, always | Hears from customers, plays their voice notes, sees orders |

Everything not in English has English subtitles.

## Who answers

Code decides, never the AI.

- One person for each topic. If you say a name, that person answers. If it isn't theirs, they hand over in a few words: "Selvam is on that."
- At most two people speak in a turn, one after the other. A customer's voice note is part of Divya's turn.
- While Selvam waits for a yes, he always speaks last. Nobody else asks you anything then, so a yes can only be his. A yes with Karthik's or Divya's name in it, or one about telling the client, never deletes anything.
- Holding to talk or hanging up cuts everyone off, and a late line never plays.

## Fixed story, live words

**Fixed by us:** what broke, the clues, what fixes it, each person's personality and language, and the opening lines.

**Written live by AI:** Selvam's answers, based on what the player just said. The dialogue in [level-1.md](level-1.md) is a guide to how they talk, not a script.

Karthik and Divya say short fixed lines, which are recorded once and reused, so they answer faster than Selvam. When one of them would repeat a line on their own, the AI words it again from the same fact, and code checks it.

Example: asked "What's filling the disk?" or "எது space எடுக்குது?", Selvam answers in his own words, but the fact is always 180 GB of logs.

Our code holds the facts, as described in [architecture.md](architecture.md). The AI must not invent another problem or let the player win by accident. [verification.md](verification.md) checks this.

## How they behave

- **Selvam has opinions.** "Restart பண்ணலாமா?" Sometimes he is wrong, and the player decides.
- **Selvam asks before every delete.** He says what will be kept and what will be lost, then waits for a yes. This question is always the level's own words, never the AI's.
- **Selvam teaches when asked.** "What's df?" gets one plain line and an offer to run it.
- **Karthik wants an update.** "What do I tell the client?" He asks once, and the player explains in one plain sentence. See [the skill card](game-features.md#skill-card).
- **Nobody** shouts, blames or gives a lecture.
