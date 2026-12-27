# Tech stack

One language, TypeScript, and only free tools apart from Sarvam credits. Check each provider's page before relying on a limit, because they change.

## What we use

| Part | Choice | Cost |
|---|---|---|
| Website and game server | [Next.js](https://github.com/vercel/next.js), React, TypeScript | Free |
| Installing and running scripts | [Bun](https://github.com/oven-sh/bun) 1.5. Node runs the server | Free |
| Hosting | [Vercel Hobby](https://vercel.com/docs/plans/hobby) | Free for non-commercial use |
| Hearing | Sarvam Saaras v4 | ₹0.49 a minute |
| Speaking | Sarvam Bulbul v4 Flash, or v3 for some languages | ₹2 or ₹3 per 1,000 characters |
| Brain | Sarvam 105B Conversations, through the v2 chat API | ₹10 per 10 lakh tokens in, ₹25 out |
| Pretend server | [just-bash](https://github.com/vercel-labs/just-bash) (Apache-2.0), plus our own commands | Free |
| Selvam's Mac | [macos-ui](https://github.com/sylonik/macos-ui) and Magic UI Terminal (both MIT) | Free |
| Graphs, tables, score | [shadcn/ui](https://github.com/shadcn-ui/ui) and [Magic UI](https://github.com/magicuidesign/magicui) (both MIT) | Free |
| Styling | Tailwind CSS | Free |
| Saves, scores, limits | [Upstash Redis](https://upstash.com/pricing/redis) | Free: 500,000 commands a month |
| Leaderboard, streaks | [Trophy UI](https://github.com/trophyso/ui) (MIT) | Free |
| Checking forms and levels | [zod](https://github.com/colinhacks/zod) (MIT) | Free |
| Checks | [Vitest](https://github.com/vitest-dev/vitest) and [Playwright](https://github.com/microsoft/playwright) | Free |
| Errors and where players get stuck | [PostHog](https://posthog.com/pricing), events from our server only | Free: 1 million events a month |
| Sounds | CC0 clips, such as [Kenney's](https://kenney.nl/assets/interface-sounds) | Free |

A 5-minute call should cost about ₹8 to ₹10 in Sarvam credits. This is an estimate, not measured.

## How the pieces are used

- **just-bash** has no `df`, `sudo` or `ssh`, and its `find` cannot delete by age. We add those. The 180 GB of logs is a number in the game state, not real files.
- **macos-ui and Magic UI** are copied into the project with their licence files, not installed.
- **PostHog** never receives voices, transcripts or keys.

## What we skipped

| Option | Why |
|---|---|
| LiveKit, Pipecat | Hold to talk over plain HTTP already works. Live audio adds a second language, more hosting and monthly minutes |
| Temporal, Inngest | Nothing to orchestrate. Levels are made ahead of time |
| Sentry | PostHog covers errors too |
| Langfuse and similar | Our own scorecard answers what we need to know |
| Supabase | Free projects can pause when quiet |
| Other models on Sarvam's platform | The public game should run on Sarvam's own models |

What we give up without LiveKit: you can't talk over someone without pressing the button. Pressing it while they speak should stop them.

See [architecture.md](architecture.md) for how these fit together.
