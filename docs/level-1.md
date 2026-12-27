# Level 1: the disk is full

**Cause:** debug logging was left on after yesterday evening's release. It filled the server's disk with logs, and orders stopped.

**To win:** turn off debug logging and clear the logs. Undoing the release also turns debug logging off, so that plus clearing the logs wins too.

## Facts

Every screen, command and line uses these.

| Fact | Value |
|---|---|
| Disk | 200 GB: 180 GB of shop logs and 20 GB of everything else |
| Log growth with debug on | About 22.5 GB an hour, for 8 hours |
| Keeping the last 4 hours | 90 GB of logs, so the disk drops to 55% |
| Second call, 47 minutes later | 64% and still climbing |
| Logs | `/var/log/shop` |
| Setting | `LOG_LEVEL=debug` in `/etc/shop/shop.conf` |
| Command shown for the delete | `sudo find /var/log/shop -name '*.log' -mmin +240 -delete` |

The player can ask to keep any number of hours. Code works out the new size.

The dialogue below is the locked version, in English. It still has to be rewritten in each person's language mix. Lines marked "You" are examples of what a player might say.

## Part 1, 2:47 AM

- Karthik: Hey, sorry, were you sleeping? Nobody's able to place an order. Selvam and Divya are also here.
- Divya: Hi. Yeah, it's a lot of complaints.
- **You:** What are customers seeing?
- Divya: Just "Something went wrong". They press Pay, that comes, that's it. Started some twenty minutes back.
- **You:** Selvam, any errors in the logs?
- Selvam: One sec, VPN is... okay, I'm in. Yeah. "No space left on device." Everywhere.
- Karthik: Space as in... storage?
- Selvam: Disk full. Hundred percent.
- **You:** What's taking up the space?
- Selvam: Checking... logs. 180 GB of logs. On a 200 GB disk.
- **You:** Delete the old ones, keep the recent ones.
- Selvam: Okay, keeping the last few hours. Deleting... done. 55 percent now.
- Divya: Wait, one order came. Two. Yeah, they're coming.
- Karthik: Oh, thank God. Okay, I'll tell the client it's fixed. Go sleep, all of you.
- Divya: Good night, guys.

The call ends. Silence. Fade to black.

## Part 2, 3:34 AM

The phone rings again.

- Karthik: Hey... you're not going to like this.
- Selvam: Disk is at 64 and still climbing. It was 55 when we hung up. It'll be full again by morning.
- Karthik: I just told them it's fixed.
- **You:** What's writing so much?
- Selvam: App log. It's just... scrolling. Every request, full details. Oh. Debug logging is on.
- Karthik: Since when?
- Selvam: Yesterday evening's release, I think. We turned it on to check something.
- **You:** Turn it off, then clear the logs again.
- Selvam: Turning it off... restarting the app. Okay, it's stopped. Clearing... 31 percent.
- *Three seconds of silence.*
- Selvam: Still 31.
- Divya: Orders are fine on my side.
- Karthik: I'm not telling the client anything for ten minutes.

## When the player says something else

| Player says | What happens |
|---|---|
| Restart the server | Selvam: Restarted. Same error. |
| Add more disk | Selvam: I can, but it'll take a while. Something's still eating it, no? |
| Delete everything | Selvam: Everything? Then we can't check what happened. Sure? On a yes he does it, and the clue is gone in the second call. |
| Undo the release | It turns debug logging off. The logs still have to be cleared. |
| Turn off debug logging, in part 1 | Selvam: Oh. Yeah, it's on. Turning it off. Once the disk is cleared, skip part 2 and give a top score. |
| How long will it take? | Karthik: That's what the client is asking me. |
| Something unrelated | Karthik: Sorry, can we fix this first? |
| Something unclear | Selvam: Sorry, you broke up. Say that again? |

## When the player goes quiet

| When | What happens |
|---|---|
| 10 seconds | Karthik: Hello? You there? |
| 30 seconds, part 1, hints on | Selvam: Should I check what's taking up the space? |
| 30 seconds, part 2, hints on | Selvam: Should I see what's writing to the log? |
| Disk reaches 100% in part 2 | Divya: Orders stopped again. The player can still win, with a lower score. |

## End screen

It changes with how the player did, with [stars and a score](game-features.md#stars-and-score). Example:

- **Fixed in** 6 minutes
- **What broke:** debug logging was left on, and it filled the disk.
- **What you did well:** you asked for the exact error first.
- **What you missed:** you cleared the space without asking why it filled up.
- **Next time:** set an alert at 80%, and delete old logs automatically.

Until Karthik is added in [phase 4](phases/4-team-and-ending.md), Selvam makes the first call.
