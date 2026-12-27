# 3 AM

A voice game about fixing a real outage with your team.

Your phone rings at 2:47 AM. The app is down and nobody can place an order. You pick up and talk Karthik, Selvam and Divya through fixing it, in Tamil, Hindi, English or a mix. There is no multiple choice: you say what you would really say, and the team does it.

![Sketch of the three screens: the phone rings, the call, and what you learned](checkpoint-1-final.png)

## Who it is for

Indian developers. Most of us first handle an outage during a real one. This is a safe place to practise, the way teams really talk.

## How it will use Sarvam

- **[Saaras](https://docs.sarvam.ai/api/api-guides-tutorials/models/saaras)** hears what you say, even when you mix languages.
- **[Sarvam 105B](https://docs.sarvam.ai/api/token-factory/models/sarvam-105b)** plays the team and works out what you meant.
- **[Bulbul](https://docs.sarvam.ai/api/api-guides-tutorials/models/bulbul)** gives each teammate a voice.

## Run it

You need [Bun](https://bun.com) 1.5 and Node 24.15 or later.

```bash
bun install
bunx playwright install chromium
bun run dev
```

| Command | What it does |
|---|---|
| `bun run dev` | Opens the game at http://localhost:3000. Put your key in `SARVAM_API_KEY` first to play by voice. Without a key you can type simple English orders |
| `bun run record:lines` | Records the team's fixed lines and waiting lines once, so they play at once. Spends about ₹6 the first time, and nothing after that |
| `bun run record:notes` | Records any customer note missing from `src/levels/notes`. Needs `ffmpeg` |
| `bun run demo` | Runs the call with Selvam on port 3047. It needs `SARVAM_HACKATHON_API_KEY` in the environment and spends credits |
| `bun run play` | Plays level 1 by typing in the terminal. The free brain knows simple English orders. Add `--sarvam` to use Sarvam 105B, which needs `SARVAM_API_KEY`, and `--language=tamil` or `--language=hindi` |
| `bun run verify` | Runs every free check and prints a scorecard |
| `bun run verify:paid` | Scores the order list on Sarvam 105B. Spends credits. `verify:questions` and `verify:calls` do the same for questions and whole voice calls |
| `bun run verify:players` | Lets fake players play whole calls on Sarvam 105B. Spends credits |

## Status

Entered in the Sarvam Year-End Hackathon, in the "Learn a New Skill" track. You can play level 1 by voice on a local machine, with the whole team. The full game is still being built.

The plan, phase by phase, is in [docs](docs/README.md).
