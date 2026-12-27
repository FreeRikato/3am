# Screens

There are three. The layout follows [the first sketch](../checkpoint-1-final.png).

```mermaid
flowchart LR
    A["1. Phone ringing<br/>2:47 AM"] -->|"pick up"| B["2. On the call"]
    B -->|"disk cleared"| C["Black screen<br/>a few seconds of quiet"]
    C -->|"3:34 AM, rings again"| A
    B -->|"real cause fixed"| D["3. Fixed"]
    D -->|"play again"| A
```

1. **Phone ringing.** The time, "Karthik calling" and a button to pick up. No home page or login. The browser asks for the mic on pick up.
2. **On the call.** Who is speaking, captions with English subtitles, how long orders have been down, a box to type in, and hang up.
3. **Fixed.** Stars and score, what broke, what you did well, what you missed, [Rewind](game-features.md#rewind) and "Play again".

The second call reuses screens 1 and 2. Finding the real cause in the first call skips it.

## Small extras

- **Connecting:** the phone keeps ringing
- **Mic blocked:** type instead
- **Call dropped:** call back

## Look: his desk

Selvam sits in his dark room beside his laptop, and you watch his screen. Karthik and Divya are on a phone to the right. Captions are large and centred, with the controls at the bottom.

## Selvam's Mac

A Mac-style desktop with a browser, a terminal and the team chat. He opens whichever one your request needs.

- The player only watches. Nothing inside the screen can be clicked.
- Browser pages: the shop, server graphs and release history.
- No Apple logo, icons or wallpaper, and no real browser logos.
- Everything on it also exists as text for screen readers.

Every window is ready-made. The game only says which one to open and what to put in it, as described in [architecture.md](architecture.md).
