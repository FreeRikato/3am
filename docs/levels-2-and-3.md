# Levels 2 and 3

Both are built, and all three levels are open from the start. The player picks one on the ringing screen. The words are in `src/levels/level-2.ts` and `src/levels/level-3.ts`.

| | Level 2 | Level 3 |
|---|---|---|
| **What people see** | The app loads forever | Customers are charged twice |
| **Cause** | Tonight's release opens database connections and never gives them back | The payment service is slow, and the app charges again without checking the first payment |
| **Tempting wrong fix** | Restart. It works for a few minutes, then hangs again | Refund a few people and stop there |
| **Real fix** | Undo the release that leaks connections | Stop the retries, then make each payment count only once |
| **Costs a star** | Restarting the database, which cuts off people who are paying | Refunding everyone, even people who were charged correctly |
| **Lost** | Hanging up while the app is stuck, or all 100 connections taken in the second call | Hanging up while people are charged twice, or 200 people charged twice in the second call |
| **Pages to show** | Connection count graph, release history | Payments table, retry setting, release history |

The Bengali and Marathi customer notes are not built, because they need recordings.

How a level is played is in [architecture.md](architecture.md#levels-2-and-3). A level is ready only when it passes the level check in [verification.md](verification.md#5-level-check), which `checks/stories` runs for every level.
