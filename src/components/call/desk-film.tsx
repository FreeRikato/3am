"use client";

import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import type { CallView } from "./session";

type Clip = "wake" | "ring" | "ring-again" | "open";
const CLIPS: readonly Clip[] = ["wake", "ring", "ring-again", "open"];
const LOOPS: ReadonlySet<Clip> = new Set(["ring", "ring-again"]);

const LAST_FRAME = "/desk/landed.jpg";

export const LastFrame = () => <div aria-hidden className="landed" style={{ backgroundImage: `url(${LAST_FRAME})` }} />;

type DeskFilmProps = Pick<CallView, "phase" | "part">;

export function DeskFilm({ phase, part }: DeskFilmProps) {
  preload(LAST_FRAME, { as: "image" });
  const films = useRef(new Map<Clip, HTMLVideoElement>());
  const [hasWoken, setHasWoken] = useState(part === 2);
  const [shown, setShown] = useState<Clip>(part === 2 ? "ring-again" : "wake");
  const ringing = part === 2 ? "ring-again" : hasWoken ? "ring" : "wake";
  const wanted: Clip = phase === "connecting" ? "open" : ringing;
  useEffect(() => {
    const film = films.current.get(wanted);
    if (!film || phase === "asleep") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (wanted !== "wake") film.currentTime = 0;
    void film.play().catch(() => undefined);
  }, [wanted, phase]);
  return (
    <div aria-hidden className="contents">
      {CLIPS.map((clip) => (
        <video
          key={clip}
          ref={(film) => {
            if (film) films.current.set(clip, film);
            return () => void films.current.delete(clip);
          }}
          className="film"
          hidden={clip !== shown}
          muted
          playsInline
          preload="auto"
          loop={LOOPS.has(clip)}
          poster={clip === "wake" ? "/desk/asleep.jpg" : undefined}
          onPlaying={() => {
            setShown(clip);
            for (const [other, film] of films.current) if (other !== clip) film.pause();
          }}
          onEnded={clip === "wake" ? () => setHasWoken(true) : undefined}
        >
          <source src={`/desk/${clip}.webm`} type="video/webm" />
          <source src={`/desk/${clip}.mp4`} type="video/mp4" />
        </video>
      ))}
    </div>
  );
}
