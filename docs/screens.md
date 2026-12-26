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
3. **Fixed.** Time taken, what broke, what you did well, what you missed, next time, "Go back to sleep" and "Play again".

The second call reuses screens 1 and 2. Finding the real cause in the first call skips it.

## Small extras

- **Connecting:** the phone keeps ringing
- **Mic blocked:** type instead
- **Call dropped:** call back

## Look

Not decided. Three options are being drawn in Figma:

- **Ink:** the first sketch, drawn properly by hand
- **Three windows:** each teammate is at home at night, and their window lights up when they speak
- **The words:** no portraits, only what people say, in very large Tamil, Devanagari and Latin letters
