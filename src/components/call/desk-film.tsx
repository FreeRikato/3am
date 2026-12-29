"use client";

import { useEffect, useRef, useState } from "react";
import { loadFace } from "@/components/faces/face";
import { TEAM } from "@/components/faces/feelings";
import type { CallSession, CallView } from "./session";

type Clip = "wake" | "ring" | "ring-again" | "open";
const CLIPS: readonly Clip[] = ["wake", "ring", "ring-again", "open"];
const LOOPS: ReadonlySet<Clip> = new Set(["ring", "ring-again"]);

const FILES: Readonly<Record<Clip, string>> = { wake: "wake-2", ring: "ring-2", "ring-again": "ring-again-2", open: "open-3" };

type DeskFilmProps = Pick<CallView, "phase" | "part"> & Pick<CallSession, "lidIsOpen">;

export function DeskFilm({ phase, part, lidIsOpen }: DeskFilmProps) {
  const films = useRef(new Map<Clip, HTMLVideoElement>());
  const [hasWoken, setHasWoken] = useState(part === 2);
  const [shown, setShown] = useState<Clip>(part === 2 ? "ring-again" : "wake");
  const first: Clip = part === 2 ? "ring-again" : "wake";
  const [isFirstReady, setIsFirstReady] = useState(false);
  const canLoadRest = isFirstReady || phase === "ringing" || phase === "connecting" || phase === "call";
  useEffect(() => {
    if (canLoadRest) void Promise.allSettled(TEAM.map(loadFace));
  }, [canLoadRest]);
  const ringing = part === 2 ? "ring-again" : hasWoken ? "ring" : "wake";
  const wanted: Clip = phase === "connecting" || phase === "call" ? "open" : ringing;
  useEffect(() => {
    const film = films.current.get(wanted);
    if (!film || phase === "asleep" || phase === "call") return;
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
            if (clip === first && film && film.readyState >= film.HAVE_ENOUGH_DATA) setIsFirstReady(true);
            return () => void films.current.delete(clip);
          }}
          className="film"
          data-clip={clip}
          hidden={clip !== shown}
          muted
          playsInline
          preload={clip === first || canLoadRest ? "auto" : "none"}
          loop={LOOPS.has(clip)}
          poster={clip === "wake" ? "/desk/asleep.webp" : undefined}
          onCanPlayThrough={clip === first ? () => setIsFirstReady(true) : undefined}
          onPlaying={() => {
            setShown(clip);
            for (const [other, film] of films.current) if (other !== clip) film.pause();
          }}
          onEnded={clip === "wake" ? () => setHasWoken(true) : clip === "open" ? lidIsOpen : undefined}
        >
          <source src={`/desk/${FILES[clip]}.av1.mp4`} type={'video/mp4; codecs="av01.0.05M.08"'} />
          <source src={`/desk/${FILES[clip]}.webm`} type="video/webm" />
          <source src={`/desk/${FILES[clip]}.mp4`} type="video/mp4" />
        </video>
      ))}
    </div>
  );
}
