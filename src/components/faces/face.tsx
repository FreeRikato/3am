"use client";

import { useEffect, useRef } from "react";
import type { Teammate } from "@/game/shapes";
import { createActor, type Cue } from "./actor";
import { drawFace, HEIGHT, WIDTH, type Parts } from "./draw";

const FRAME_MS = 1000 / 30;

const loading = new Map<Teammate, Promise<Parts>>();

export function loadFace(who: Teammate): Promise<Parts> {
  const parts = loading.get(who) ?? fetchParts(who);
  loading.set(who, parts);
  parts.catch(() => loading.delete(who));
  return parts;
}

async function fetchParts(who: Teammate): Promise<Parts> {
  const load = async (part: keyof Parts) => {
    const image = new Image();
    image.src = `/faces/${who}/${part}.webp`;
    await image.decode();
    return image;
  };
  const [f, l, r, d, u, a, t, b, bg, palm, fist] = await Promise.all([load("f"), load("l"), load("r"), load("d"), load("u"), load("a"), load("t"), load("b"), load("bg"), load("palm"), load("fist")]);
  return { f, l, r, d, u, a, t, b, bg, palm, fist };
}

type FaceProps = Pick<Cue, "mood" | "isSpeaking"> & { readonly who: Teammate; readonly loudness: () => number };

export function Face({ who, mood, isSpeaking, loudness }: FaceProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cue = useRef({ mood, isSpeaking, loudness });
  useEffect(() => {
    cue.current = { mood, isSpeaking, loudness };
  }, [mood, isSpeaking, loudness]);
  useEffect(() => {
    const pen = canvas.current?.getContext("2d");
    if (!pen) return;
    const act = createActor(who);
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)");
    let next = 0;
    let drawnAt = 0;
    let isGone = false;
    void loadFace(who).then((parts) => {
      const frame = (at: number) => {
        if (isGone) return;
        next = requestAnimationFrame(frame);
        if (at - drawnAt < FRAME_MS - 2) return;
        drawnAt = at;
        const { mood: feels, isSpeaking: speaks, loudness: level } = cue.current;
        drawFace(pen, who, parts, act(at, { mood: feels, isSpeaking: speaks, loudness: speaks ? level() : 0 }, isStill.matches));
      };
      next = requestAnimationFrame(frame);
    }, () => undefined);
    return () => {
      isGone = true;
      cancelAnimationFrame(next);
    };
  }, [who]);
  return <canvas ref={canvas} width={WIDTH} height={HEIGHT} data-mood={mood} aria-hidden className="face" />;
}
