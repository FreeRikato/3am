# Tech stack

Prices and limits were read from each provider's site on Dec 26, 2026.

## What we use

| Part | Choice | Cost |
|---|---|---|
| Call screen | Next.js, React and TypeScript, from [LiveKit's starter](https://github.com/livekit-examples/agent-starter-react) (MIT) | Free |
| Styling | Tailwind CSS and LiveKit's UI parts | Free |
| Live call | LiveKit Cloud, Build plan | Free within limits |
| Call handler | Python and [LiveKit Agents](https://github.com/livekit/agents) 1.9 (Apache 2.0) | Free |
| Story and rules | Our own Python | Free |
| Speech to text | Sarvam Saaras v4 | ₹0.49 a minute |
| Dialogue | Sarvam 105B Conversations | ₹10 per 10 lakh tokens in, ₹25 out |
| Voices | Sarvam Bulbul v4 Flash | ₹2 per 1,000 characters |
| Sounds | LiveKit background audio and Freesound CC0 clips | Free |
| Testing | pytest and LiveKit's test tools | Free, apart from small Sarvam usage |
| Hosting the page | Vercel Hobby | Free |

A 5-minute call should cost about ₹8 to ₹10 in Sarvam credits. This is an estimate, not measured.

## Why LiveKit

It has an official Sarvam plugin, and Sarvam publishes [a working mixed-language example](https://github.com/sarvamai/sarvam-ai-cookbook/tree/main/examples/LiveKit_Voice_Agent) with it. It handles the live call, turn-taking and interruptions, and each teammate can have a different voice.

## What we skipped

| Option | Why |
|---|---|
| Claude Agent SDK | Needs a paid API key, and Sarvam should write the dialogue |
| Sarvam Voice Agents | One voice for the whole call, and we need three. ₹3.50 a minute |
| Pipecat | Good and free, but its own hosting is paid |
| Hugging Face Spaces | Hosting an app like ours needs a paid plan |
| Vercel AI SDK, or our own voice code | We would have to build the live call ourselves |

## LiveKit free plan limits

- 1,000 agent minutes a month
- 5 calls at once
- 1 agent deployment
- The first call after a quiet spell can take 10 to 20 seconds to connect. Keep the phone ringing meanwhile.
- It stops at the limit instead of charging.
