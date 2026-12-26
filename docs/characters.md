# Characters

Names are placeholders and can still change.

| Person | Language | Role on the call |
|---|---|---|
| Karthik | English | Calls you, and talks to the client |
| Selvam | Tamil + English | On the server, checks and fixes things |
| Divya | Hindi + English | Hears from customers, sees orders |

## Fixed story, live words

**Fixed by us:** what broke, the clues, what fixes it, each person's personality and language, and the opening lines.

**Written live by Sarvam's AI:** everything said after that, based on what the player just said. The dialogue in [level-1.md](level-1.md) is a guide to how they talk, not a script.

Example: asked "What's filling the disk?" or "எது space எடுக்குது?", Selvam answers in his own words, but the fact is always 180 GB of logs.

Our code holds the facts: how full the disk is, what is on, and whether it is fixed. The AI must not invent another problem or let the player win by accident. This needs tests.
