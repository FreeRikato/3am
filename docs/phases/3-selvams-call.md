# Phase 3: Selvam's call

**Goal:** win or lose level 1 by voice.

**Tech:** Saaras v4, Bulbul v4 Flash, macos-ui, Magic UI Terminal, shadcn/ui, Tailwind.

```mermaid
flowchart LR
    Talk["Hold and talk"] --> Hear["Saaras hears"]
    Hear --> Engine["Engine"]
    Hear --> Wait["Waiting line plays"]
    Engine --> Mac["Mac shows it"]
    Engine --> Voice["Bulbul speaks"]
```

## How

1. Move the ringing, dark room and hold to talk into React, keeping how they feel.
2. Bring in the Mac preview with both licence files, and place it in [his desk scene](../screens.md#look-his-desk).
3. Make the Mac play the engine's events. Remove its own copy of the rules.
4. Add the browser pages: shop, server graphs, release history.
5. Record the waiting lines ahead of time.
6. Add the language choice, the hints setting and "Sure?" before a delete.
7. Fix the frozen pick up, hang up, Enter key and screen reader problems.

## Done when

- The browser check plays a full win and a full loss with a pretend microphone.
- Hanging up during a reply leaves nothing playing.
- First sound and real answer meet the time targets.
- The terminal, graph and spoken numbers always agree.

Before: [2. Engine](2-engine.md). Next: [4. Team and ending](4-team-and-ending.md)
