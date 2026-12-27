# Phase 5: Public link

**Goal:** a stranger can play safely, with no login.

**Tech:** Vercel Hobby, Upstash Redis.

```mermaid
flowchart LR
    Visitor --> Limit{"Free call left?"}
    Limit -->|"Yes"| Mine["Our Sarvam key"]
    Limit -->|"No"| Own["Their own key, never saved"]
    Mine --> Play["Play"]
    Own --> Play
```

## How

1. Move saves to Upstash, and accept a turn only if its number is the next one.
2. Count calls per visitor, per network and for everyone together. The total cap is the one that protects the credits.
3. Limit recording length, message size and call length.
4. Pass a visitor's own key through for that call only, and strip keys from error messages.
5. Show a kind message when the free calls run out.

## Done when

- The public link checks pass in a private window with no key.
- Extra calls are refused at the cap, including many at once.
- A call survives a server restart.
- A search of logs, saves and pages finds no key.

Before: [4. Team and ending](4-team-and-ending.md). Next: [6. Reasons to return](6-reasons-to-return.md)
