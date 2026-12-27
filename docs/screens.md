# Screens

There are three. The layout follows [the first sketch](../checkpoint-1-final.png).

```mermaid
flowchart LR
    A["1. Phone ringing<br/>2:47 AM"] -->|"pick up"| B["2. On the call"]
    B -->|"disk cleared"| C["Black screen<br/>a few seconds of quiet"]
    C -->|"3:34 AM, rings again"| A
    B -->|"real cause fixed"| D["3. Fixed"]
    D -->|"play again"| A
    D -->|"rewind"| B
```

1. **Phone ringing.** The time, "Karthik calling" and a button to pick up. No home page or login. The browser asks for the mic on pick up.
2. **On the call.** Who is speaking, captions with English subtitles, how long orders have been down, a box to type in, and hang up. While he waits for a yes, a box says what a yes and a no will do, with a button for each.
3. **The ending.** Stars and score, "Play again", the morning report, the skill card and [Rewind](game-features.md#rewind). It shows after a win, a loss or a hang up. Focus starts on the title, and each moment in the timeline is a button.

The second call reuses screens 1 and 2. Finding the real cause in the first call skips it.

## Small extras

- **Connecting:** the phone keeps ringing
- **Mic blocked:** type instead
- **Call dropped:** call back

## Look: his desk

Selvam sits in his dark room beside his laptop, and you watch his screen. Karthik and Divya are on a phone to the right. The phone shows who is on mute and who is speaking. On small screens a line at the top says the same. Captions are large and centred, with the speaker's name above and the line before it in small, and the controls at the bottom.

## Selvam's Mac

A Mac-style desktop with a browser, a terminal and the team chat. He opens whichever one your request needs.

- The player only watches. Nothing inside the screen can be clicked.
- The pointer, the typing and the windows move at the speed in [pace.md](pace.md).
- An open graph keeps itself up to date.
- Browser pages: the shop, server graphs and release history.
- No Apple logo, icons or wallpaper, and no real browser logos.
- Everything on it also exists as text for screen readers.

Every window is ready-made. The game only says which one to open and what to put in it, as described in [architecture.md](architecture.md).
