# Screens

There are three: the desk, the call and the ending.

```mermaid
flowchart LR
    Z["Your desk, asleep<br/>2:46 AM"] -->|"click"| A["1. Phone ringing<br/>2:47 AM"]
    A -->|"open the laptop"| B["2. On the call"]
    B -->|"disk cleared"| C["Black screen<br/>a few seconds of quiet"]
    C -->|"3:34 AM, rings again"| A
    B -->|"real cause fixed"| D["3. The ending"]
    D -->|"play again"| A
    D -->|"rewind"| B
```

1. **The desk.** A dark desk at 2:46 AM. Click anywhere and the phone lights up and buzzes. It shows the time, "Karthik is calling", the language, the hints switch and "Open the laptop". Opening it flies the camera into the call. No home page or login. The browser asks for the mic when the laptop opens.
2. **On the call.** Selvam's screen, the three people, the subtitles, the controls and how long orders have been down. While he waits for a yes, a line says what a yes and a no will do, with a button for each.
3. **The ending.** Stars and score, "Play again", the morning report, the skill card and [Rewind](game-features.md#rewind). It shows after a win, a loss or a hang up. Focus starts on the title, and each moment in the timeline is a button. It sits on the same blurred room as the call.

The second call reuses screens 1 and 2. Finding the real cause in the first call skips it.

## Small extras

- **Connecting:** the laptop opens while the call connects
- **Mic blocked:** type instead
- **Call dropped:** call back

## Look: the desk film

Four short silent clips in `public/desk`, as AV1, with VP9 and H.264 for older devices: `wake-2`, `ring-2`, `ring-again-2` and `open-3`. The two rings loop. The phone in them says "Work call" and "It can't wait", because players can rename the caller and each level has its own problem. `asleep.webp` is the first frame, and `room.jpg` is the blurred room behind the call and the ending. With reduced motion the clips do not play.

`open-3` stops on the open laptop, whose screen shows only the blurred room. The real call then appears inside that screen and grows to full size in 0.85 s, while the stopped film grows by the same amount behind it. Karthik starts talking when it lands. On a slow connection the film waits on the open laptop. The place of the screen in the last frame is written in `landing.ts`, so a new `open` clip needs new numbers there.

`wake-2` loads first. The other clips and the faces wait until it can play to the end, or until the phone rings. Browsers reuse the files in `public/desk` for a day, so give a changed clip a new name if players must see it at once.

## Look: before the call

While the phone rings there are two choices and one big button. **Change problem** shows the broken shop on three phones, one for each level, with Surprise me and Bring your own outage below. **Settings** holds the language, hints and the team's names, and the browser keeps them for next time. Picking a phone closes the pop-up.

## Look: the call

Selvam's screen is large and nothing sits on top of it. Selvam, Karthik and Divya are tiles to its right, and whoever is speaking gets a yellow outline and moving bars. They are cartoons drawn live, and they react to the call. Subtitles are at the bottom left. Hold to talk, the keyboard and hang up are beside them, and the order counter is at the bottom right. On a phone the people sit in a row under the screen.

How they react:

- Each reacts in their own way. Karthik worries about the client, Selvam is calm and dry, Divya shows everything. When you delete every log, Selvam covers his face, Karthik breathes out because orders are back, and Divya is sad.
- They react to: a full disk, a clue, the cause found or turned off, a delete that waits for a yes, your no, logs kept or all gone, a restart that does not help, orders back or stopped, the second call, a problem on the line, an off-topic request, their own name, you starting to talk, winning and losing.
- After 14 quiet seconds one of them yawns or looks around. Never while someone speaks, and nobody yawns while Selvam waits for a yes.
- Whoever speaks keeps the yellow outline, a moving mouth and an uncovered face.
- Nobody makes the same reaction twice in a row. With reduced motion each reaction is one still pose.
- In a level the faces do not know yet, they stay calm until orders come back.

Nothing moves but the words. Everything is sized from the window, never from the text:

- The subtitle area has a fixed height. The name and the first line always start at the same place.
- What was said before sits to the right of the name. It gives up its place when a line is very long.
- A long line gets a smaller size from a short list, never under 16 px. At the two smallest sizes the name moves into the first line.
- "Say yes or no" and its buttons have their own place under the order counter. On a phone only the buttons show, beside the counter, because the subtitles already ask.
- Problems have their own line above the controls.

## Selvam's Mac

A Mac-style desktop with a browser, a terminal and the team chat. He opens whichever one your request needs.

- The player only watches. Nothing inside the screen can be clicked.
- The pointer, the typing and the windows move at the speed in [pace.md](pace.md).
- An open graph keeps itself up to date.
- Browser pages: the shop, server graphs and release history.
- No Apple logo, icons or wallpaper, and no real browser logos.
- Everything on it also exists as text for screen readers.

Every window is ready-made. The game only says which one to open and what to put in it, as described in [architecture.md](architecture.md).
