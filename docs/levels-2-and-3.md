# Levels 2 and 3

The topics are agreed. The dialogue is not written. [Level 1](level-1.md) has to be excellent first.

| | Level 2 | Level 3 |
|---|---|---|
| **What people see** | The app loads forever | Customers are charged twice |
| **Cause** | The app opens database connections and never gives them back | The payment service is slow, and the app retries without checking the first payment |
| **Tempting wrong fix** | Restart. It works for a few minutes, then hangs again | Refund a few people and stop there |
| **Real fix** | Undo the release that leaks connections | Stop the retries, then make each payment count only once |
| **Customer voice note** | Bengali: "It loads forever" | Marathi: "Money was cut twice" |
| **Pages to show** | Connection count graph, release history | Payments table, retry setting |

Both use the same parts as level 1: a facts file, the pretend server, and the browser and terminal windows. Only the facts, clues and rules change.

A level is ready only when it passes the level check in [verification.md](verification.md#5-level-check). One star in a level unlocks the next.
