"use client";

import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { loadFace } from "@/components/faces/face";
import { TEAM } from "@/components/faces/feelings";
import type { CallView } from "./session";

type Clip = "wake" | "ring" | "ring-again" | "open";
const CLIPS: readonly Clip[] = ["wake", "ring", "ring-again", "open"];
const LOOPS: ReadonlySet<Clip> = new Set(["ring", "ring-again"]);

const LAST_FRAME = "/desk/landed.webp";

export const LastFrame = () => <div aria-hidden className="landed" style={{ backgroundImage: `url(${LAST_FRAME})` }} />;

type DeskFilmProps = Pick<CallView, "phase" | "part">;

export function DeskFilm({ phase, part }: DeskFilmProps) {
  const films = useRef(new Map<Clip, HTMLVideoElement>());
  const [hasWoken, setHasWoken] = useState(part === 2);
  const [shown, setShown] = useState<Clip>(part === 2 ? "ring-again" : "wake");
  const first: Clip = part === 2 ? "ring-again" : "wake";
  const [isFirstReady, setIsFirstReady] = useState(false);
  const canLoadRest = isFirstReady || phase === "ringing" || phase === "connecting";
  if (canLoadRest) preload(LAST_FRAME, { as: "image" });
  useEffect(() => {
    if (canLoadRest) void Promise.allSettled(TEAM.map(loadFace));
  }, [canLoadRest]);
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
            if (clip === first && film && film.readyState >= film.HAVE_ENOUGH_DATA) setIsFirstReady(true);
            return () => void films.current.delete(clip);
          }}
          className="film"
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
          onEnded={clip === "wake" ? () => setHasWoken(true) : undefined}
        >
          <source src={`/desk/${clip}-2.av1.mp4`} type={'video/mp4; codecs="av01.0.05M.08"'} />
          <source src={`/desk/${clip}-2.webm`} type="video/webm" />
          <source src={`/desk/${clip}-2.mp4`} type="video/mp4" />
        </video>
      ))}
    </div>
  );
}
