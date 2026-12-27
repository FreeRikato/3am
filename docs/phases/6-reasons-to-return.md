# Phase 6: Reasons to return

**Goal:** people come back and challenge friends. Skip this phase if time is short.

**Tech:** Upstash Redis, Trophy UI, zod, PostHog.

## How

In this order, stopping whenever time runs out:

1. Leaderboard for level 1, with nicknames only and scores from our server.
2. [Challenge link](../special-levels.md#challenge-a-friend).
3. [Levels 2 and 3](../levels-2-and-3.md).
4. [Tonight's crash](../special-levels.md#tonights-crash) with streaks and a free freeze.
5. [Surprise me](../special-levels.md#surprise-me), then [bring your own outage](../special-levels.md#bring-your-own-outage).
6. PostHog, to see where players get stuck.

## Done when

- Two people can play the same crash and compare scores.
- A score sent from the browser is refused.
- Every new level passes the [level check](../verification.md#5-level-check).

Before: [5. Public link](5-public-link.md). Next: [7. Submit](7-submit.md)
