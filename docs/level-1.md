# Level 1: the disk is full

**Cause:** debug logging was left on after yesterday evening's release. It filled the server's disk with logs, and orders stopped.

**To win:** turn off debug logging and clear the logs, in either order. Clearing once is enough. Undoing the release also turns debug logging off, so that plus clearing the logs wins too.

**To lose:** hang up while nobody can order, or let the disk fill up again in the second call.

## Facts

Every screen, command and line uses these.

| Fact | Value |
|---|---|
| Disk | 200 GB: 180 GB of shop logs and 20 GB of everything else |
| Log growth with debug on | About 22.5 GB an hour, for 8 hours |
| Keeping the last 4 hours | 90 GB of logs, so the disk drops to 55% |
| Second call, 47 minutes later | 64% and climbing faster |
| Log growth in the second call | 3 GB a game minute, because customers' apps retry their failed orders and every retry is logged in full |
| Game time | About 2 minutes a turn, so about 12 turns before the disk is full again |
| Logs | `/var/log/shop` |
| Setting | `LOG_LEVEL=debug` in `/etc/shop/shop.conf` |
| Server | `shop-1`, 4 cores, 8 GB of memory, up 41 days. The shop app and its database run on it |
| A failed order | Pay started failing at about 2:27. The cart is kept, only the order is not saved, and the customer's app sends it again by itself |
| CPU and memory | Always normal: about 2% of the CPU and 28% of the memory. They are never the cause |
| Command shown for the delete | `sudo find /var/log/shop -name '*.log' -mmin +240 -delete` |

The player can ask to keep any number of hours. Code works out the new size, at 22.5 GB for each hour kept. If so much is kept that the disk would fill before the 47 minutes are up, the phone rings early, at 90%.

The player picks Tamil, Hindi or English once, before the call, and can still mix in English.

The dialogue below is the locked version, in English, and a guide to how a call goes. The game trims it: two people speak at most in one turn, and each opening takes about 10 seconds. Lines marked "You" are examples of what a player might say.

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
- Selvam: Only the last 4 hours of logs will stay. The older ones go, and we can't get them back. Sure?
- **You:** Yes.
- Selvam: Deleting... done. 55 percent now.
- Divya: Wait, one order came. Two. Yeah, they're coming.
- Karthik: Oh, thank God. Okay, I'll tell the client it's fixed. Go sleep, all of you.
- Divya: Good night, guys.

The call ends. Silence. Fade to black.

## Part 2, 3:34 AM

The phone rings again.

- Karthik: Hey... you're not going to like this.
- Divya: Everyone's app is retrying the orders that failed earlier.
- Selvam: Disk is at 64 and climbing, faster than before. It was 55 when we hung up.
- Karthik: I just told them it's fixed.
- **You:** What's writing so much?
- Selvam: App log. It's just... scrolling. Every request, full details. Oh. Debug logging is on.
- Karthik: Since when?
- Selvam: Yesterday evening's release, I think. We turned it on to check something.
- **You:** Turn it off.
- Selvam: Turning it off... restarting the app. Okay, it's stopped. 70 percent.
- *Three seconds of silence.*
- Selvam: Still 70.
- Divya: Orders are fine on my side.
- Karthik: I'm not telling the client anything for ten minutes.

## What the second call remembers

Karthik opens the second call with what really happened in the first.

| In the first call | He says |
|---|---|
| Nothing was said about the client | I just told the client it's fixed. |
| You told him it was fixed | I told the client it's fixed, like we said. |
| You told him it wasn't over | At least I told the client we're still on it. |
| You deleted every log | The client wants to see the log from when it broke. Selvam: None left, we deleted them all. |

Selvam then says how full the disk is.

## When the player says something else

| Player says | What happens |
|---|---|
| Restart the server | Selvam: Restarted. Same error. |
| Add more disk | Selvam: I can, but it'll take a while. Something's still eating it, no? |
| Delete everything | Selvam: Everything? Then we can't check what happened. Sure? On a yes he does it, and the clue is gone in the second call. |
| Undo the release | It turns debug logging off. The logs still have to be cleared. |
| Turn off debug logging, in part 1 | Selvam: Oh. Yeah, it's on. Turning it off. Once the disk is cleared, skip part 2. |
| Anything about why orders still fail, once debug logging is off but the disk is full | Selvam adds: The old logs are still taking up the whole disk. A real player got stuck here before he said so. |
| Turn it off, then clear the logs | Two steps in one order. He turns it off, then asks "Sure?" about the logs. A no drops whatever is still waiting. |
| A command he can only look with | He runs it and says the useful part, such as "8 files, about 22.5 GB each". Anything that could change the server gets: I won't run that one, sorry. I can show you the errors, the disk, the files, or CPU and memory. |
| Check the CPU, the memory or the processes | Selvam: CPU and memory look normal, so that's not it. |
| Drop, clear, restart or roll back the database | Selvam: No, not the database. It holds every order. |
| Clear the cache | Selvam: There's no cache here to clear. |
| Stop the retries | Selvam: The retries come from the customers' apps. I can't stop them from here. |
| Two orders, one of them refused | He refuses the one and does the other. |
| How long will it take? | Karthik: That's what the client is asking me. |
| Something unrelated | Karthik: Sorry, can we fix this first? |
| Something unclear | Selvam: Sorry, you broke up. Say that again? |

## When the player goes quiet

| When | What happens |
|---|---|
| 10 seconds | Karthik: Hello? You there? Hints on or off, but never while Selvam waits for a yes |
| 30 seconds, part 1, hints on | Selvam: Should I check what's taking up the space? |
| 30 seconds, part 2, hints on | Selvam: Should I see what's writing to the log? |
| Disk reaches 100% in part 2 | Divya: Orders stopped again. The call is lost, with no stars. |

## End screen

It changes with how the player did, with [stars and a score](game-features.md#stars-and-score). Example:

- **Fixed in** 6 minutes
- **What broke:** debug logging was left on, and it filled the disk.
- **What you did well:** you asked for the exact error first.
- **What you missed:** you cleared the space without asking why it filled up.
- **Next time:** set an alert at 80%, and delete old logs automatically.

The nudge and the hint each come once for each silence. A yes to the hint runs that look. The hint is skipped once that look is done.
