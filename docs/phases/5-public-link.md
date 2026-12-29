# Phase 5: Public link

**Goal:** a stranger can play safely, with no login.

**Tech:** Vercel Hobby, Upstash Redis.

```mermaid
flowchart LR
    Visitor --> Money{"Money left today?"}
    Money -->|"No"| Typed["Typed play, costs nothing"]
    Money -->|"Yes"| Line{"Line free?"}
    Line -->|"No"| Busy["Try again in a minute"]
    Line -->|"Yes"| Calls{"Under 5 calls today?"}
    Calls -->|"No"| Typed
    Calls -->|"Yes"| Play["Play on our Sarvam key"]
```

## Limits

They all sit in `src/game/online/limits.ts`.

| Limit | Value |
|---|---|
| Calls per person a day | 5 |
| Money a day, for everyone together | ₹50 |
| Money in total | ₹500 |
| Players at once | 4 |
| Turns in one call, going back included | 40 |
| Turns a minute in one call | 12 |

A person is a random cookie. Clearing it gives five more calls, so the money caps are what protect the credits. No network address is read or stored.

## How

1. The online parts switch on when `KV_REST_API_URL`, `KV_REST_API_TOKEN` and `PUBLIC_HOST` are set. Without them, only this machine can use the route.
2. Saves and spending live in Upstash. Saves are dropped after a day.
3. The cost is reserved before each Sarvam request, so many at once can't pass the cap.
4. Players' recordings are heard and never kept.
5. The lines everyone hears are already recorded in `src/levels/voices`. `bun run record:lines` refreshes them.
6. Only the game's own page can use the route.

Playing with your own key is left out: nobody needs it to play, and it means handling strangers' keys.

## Done when

- The public link checks pass in a private window with no key. Checked on the live link: whole calls on levels 1 and 2, and a made level.
- Extra calls are refused at the cap, including many at once. Checked on Vercel with the real database.
- A call survives a server restart. Checked against a pretend database.
- just-bash runs on Vercel. A whole game was won there with pretend voices.
- A search of answers, logs and saves finds no key. Checked with a pretend key.

Before: [4. Team and ending](4-team-and-ending.md). Next: [6. Reasons to return](6-reasons-to-return.md)
