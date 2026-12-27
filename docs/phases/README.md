# Phases

Each phase has one goal and a clear finish line. A phase is done when its checks pass, not when its code is written.

```mermaid
flowchart LR
    P1["1. Checks"] --> P2["2. Engine"] --> P3["3. Selvam's call"] --> P4["4. Team and ending"] --> P5["5. Public link"] --> P6["6. Reasons to return"] --> P7["7. Submit"]
    P5 -.->|"short on time"| P7
```

| Phase | Goal |
|---|---|
| [1. Checks](1-checks.md) | The build can prove itself |
| [2. Engine](2-engine.md) | Type any order, and the right thing happens |
| [3. Selvam's call](3-selvams-call.md) | Win or lose level 1 by voice |
| [4. Team and ending](4-team-and-ending.md) | A full story that makes you want to retry |
| [5. Public link](5-public-link.md) | A stranger can play safely |
| [6. Reasons to return](6-reasons-to-return.md) | People come back and challenge friends |
| [7. Submit](7-submit.md) | Everything is sent and opens for others |

## How every phase runs

1. Write the phase's checks and watch them fail.
2. Build until they pass.
3. Climb the scores, one change at a time.
4. A fresh reviewer looks at the result.
5. Save the scorecard, then move on.

[verification.md](../verification.md) explains the checks. Pushing and going live always need the owner's yes.
