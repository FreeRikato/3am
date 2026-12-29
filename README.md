# 3 AM

3 AM is a voice game in the browser: your phone rings at 2:47 AM, a shop's app is down, and you talk your team through fixing it in the language you really speak. It is a safe place to practise handling a live outage, before a real one wakes you up.

Entered in the Sarvam Year-End Hackathon, in the "Learn a New Skill" track.

**Play it: [3am-lime.vercel.app](https://3am-lime.vercel.app)**. No login needed. Chrome on a laptop works best, with sound on.

![The call: Selvam's screen on the left, the three teammates on the right, and what they say below](docs/images/call.jpg)

## How to play

1. Click anywhere. The phone rings.
2. Click **Change problem** to pick one of three problems, or have a new one made. In **Settings**, pick one of 11 languages, give your teammates new names, and turn hints on or off.
3. Open the laptop. Karthik, Selvam and Divya are already on the call.
4. Hold the button, Space or Enter, say what you want done, and let go. You can also type.
5. Find out what broke, fix it, and make sure it stays fixed. If you only patch it, the phone rings again.

There are no commands to type and no choices to pick from. Ask questions, give orders, or say you don't know. With hints on, the game suggests a sentence for every turn.

At the end you get up to three stars, a morning report and a skill card. Pick any earlier turn in **Rewind** and the call goes on live from just before it.

**Playing with friends**

- **Leaderboard:** add your score with a nickname. A call where you used Rewind doesn't count.
- **Challenge link:** send a friend a link that shows your score and starts the same problem.
- **Tonight's crash:** one problem a night, the same for everyone, with a streak for coming back.
- **Share my score:** opens a ready-written post on X.

## Who it is for

Indian developers and students who have never been on call, or who dread it. Most people learn this during a real outage, with customers waiting. The game trains four habits:

- Look before touching anything
- Ask what changed
- Fix it safely
- Explain it clearly to someone who is not technical

## How it uses Sarvam

One turn goes through all three.

| Product | Model | What it does here |
|---|---|---|
| **Saaras** | `saaras:v4` | Hears each clip you record. We send your chosen language, code-mixed mode, and a short list of words to expect, such as "debug logging" and your teammates' names |
| **Sarvam 105B** | `sarvam-105b-conversations` | First turns your words into a small form, such as `delete_logs, keep 4 hours`. Then writes Selvam's reply from facts our code gives it |
| **Bulbul** | `bulbul:v4-flash` | Speaks for the three teammates, each with their own voice. Lines everyone hears are recorded once and kept in the repo |
| **Bulbul** | `bulbul:v3` | Spoke the customers' voice notes in Telugu, Bengali and Marathi, recorded once |

You and Selvam speak the language you pick. Karthik speaks English, and Divya speaks Hindi mixed with English, as many Indian teams do. Every line has an English subtitle.

You can speak Tamil, Hindi, English, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi or Odia, and mix in English. We wrote the game's lines in the first three. The lines in the other eight were translated by a machine and then reviewed by a second AI. No native speaker has checked those eight yet.

## How it stays truthful

**The AI only picks what you meant. Our code decides what happens.**

- The AI fills in a form from a fixed list of actions. Code turns the form into the command you see, and works out the new state of the server.
- Nothing is deleted until you clearly say yes. Code reads your own words for that, not the AI's opinion of them.
- The AI may write one kind of command itself, to look something up. Code runs it only if it is on a short read-only list, against a pretend server.
- Code checks the numbers and claims in Selvam's reply against the game. If something is wrong, he says a line we wrote instead.
- Code alone works out the stars, the score, the report and the skill card.

More in [docs/architecture.md](docs/architecture.md).

## Run it

You need [Bun](https://bun.com) 1.5, Node 24.15 or later, and internet for the first build, which downloads the fonts.

```bash
git clone https://github.com/FreeRikato/3am.git
cd 3am
bun install
bun run build
SARVAM_API_KEY=your_key bun run start
```

Open http://127.0.0.1:3000 in Chrome and allow the microphone.

Without a key, leave out `SARVAM_API_KEY=your_key`. You can then type simple English orders, such as "how full is the disk?". Use `build` and `start` as shown: `next dev` has crashed on our machine.

| Command | What it does | Spends credits |
|---|---|---|
| `bun run verify` | Runs every free check and prints a scorecard. Run `bunx playwright install chromium` first | No |
| `bun run play` | Plays level 1 by typing in the terminal | No |
| `bun run verify:paid` | Scores a list of orders on Sarvam 105B | Yes |
| `bun run verify:calls` | Plays whole voice calls in a browser | Yes |
| `bun run record:demo` | Plays the game and records the demo video. Needs `ffmpeg` and Chromium. Put `PRETEND_SARVAM=1` in front for a free run with hums for voices, `SITE_URL=` to record another address, or `DEMO_VOICES=folder` to reuse the voiced scenes of an earlier take | Yes, unless pretending |

## Levels

All three are open from the start. In each, the quick fix works for a while, and then the phone rings again.

| Level | What people see | The tempting fix | What it teaches |
|---|---|---|---|
| **1. Nobody can order** | Every payment page shows an error, because the disk is full | Delete the old logs | Find out what fills the disk |
| **2. Loads forever** | The app never finishes loading | Restart it | Look at what changed tonight |
| **3. Charged twice** | Customers pay two times for one order | Refund a few people | Stop the cause before cleaning up |

**Two ways to get a new one**, in Tamil, Hindi and English:

- **Surprise me:** Sarvam 105B makes up a new outage.
- **Bring your own outage:** paste what happened in a real one, and it becomes a level. The text goes to Sarvam AI, so leave out passwords, names and private data. We don't keep it.

The AI only fills in a form. A new level is used only after our code proves it can be won. If it can't, you get one of ours. On the public version, each person can make one new level a day, of either kind.

## Costs and limits

- On your own machine, spending stops at ₹100 in total. The count is kept in `~/.3am/purse.txt`.
- The public version allows 5 calls a day for each person, 4 players at once, and ₹50 a day for everyone together. After that you can still play by typing.
- Recordings of players are heard and never kept.

## Known limits

- The players in our real-voice tests, and in the demo video, are Bulbul voices, not people. Noisy rooms and strong accents are not tested.
- Whole calls on level 1 were tested with real Sarvam voices in all 11 languages. In Malayalam, "yes, do it" was missed at first. It is fixed, but not tested again with a voice.
- With real voices, level 2 was won in Tamil and level 3 in Hindi. Their other languages are only covered by our free tests.
- The real AI made 12 of 12 test levels for Surprise me and Bring your own outage on the first try. Three were played through by typing, and all three were won. None has been played by voice yet.
- No native speaker has checked the eight translated languages.
- It is not tested on Safari or on a real phone.
- Sarvam 105B sometimes misreads an unusual order. The game then asks again, or does nothing. It never deletes on a guess.
- In our last test with AI players on Sarvam, 6 of 9 sensible ones won. Our target is 8 in 10.

Test results are in [docs/current-state.md](docs/current-state.md), and the rest of the notes in [docs](docs/README.md).

## Licences

This repo has no licence of its own yet. It includes parts of [macos-ui](https://github.com/sylonik/macos-ui) and [Magic UI](https://github.com/magicuidesign/magicui), both MIT, with their licence files in `src/components/mac`. The pretend server uses [just-bash](https://github.com/vercel-labs/just-bash), under Apache 2.0. The fonts are Anek and IBM Plex Mono, under the SIL Open Font License.
