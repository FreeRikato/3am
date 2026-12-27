"use client";

import { useEffect, useRef } from "react";
import type { CallSession, CallView, Ending } from "./session";

function describe({ outcome, stars }: Ending): { readonly title: string; readonly next: string } {
  if (outcome === "lost") return { title: "Nobody can order", next: "One star needs orders coming in when the call ends." };
  if (stars === 1) return { title: "The disk is still filling up", next: "Two stars need the cause fixed. Something is still writing to the log." };
  if (stars === 2) return { title: "Fixed, but the logs are gone", next: "Three stars need some logs kept, so you can see what happened." };
  return { title: "Fixed for good", next: "The cause is gone and nothing important was lost." };
}

export function Ended({ view, session }: { readonly view: CallView; readonly session: CallSession }) {
  const again = useRef<HTMLButtonElement>(null);
  const { ending, problem } = view;
  const words = ending ? describe(ending) : { title: "Call ended", next: "" };
  useEffect(() => again.current?.focus(), []);
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center bg-sleep px-6 text-center">
      <h1 className="max-w-3xl text-balance text-[clamp(40px,6vw,76px)] font-bold leading-[1.05]">{words.title}</h1>
      {ending ? (
        <>
          <p className="mt-6 text-[52px] leading-none tracking-[.12em] text-lit">
            <span className="sr-only">{ending.stars} of 3 stars</span>
            <span aria-hidden>
              {"★".repeat(ending.stars)}
              <span className="text-[#39405e]">{"★".repeat(3 - ending.stars)}</span>
            </span>
          </p>
          <p className="mt-4 text-[26px] font-semibold tabular-nums">{ending.points.toLocaleString("en-IN")} points</p>
          <p className="mt-2 max-w-xl text-pretty text-[20px] text-soft">{words.next}</p>
        </>
      ) : null}
      <p role="alert" className="text-[19px] text-alert">{problem}</p>
      <button ref={again} type="button" onClick={session.playAgain} className="mt-9 rounded-xl bg-lit px-10 py-3.5 text-[22px] font-bold text-sky">
        Play again
      </button>
    </main>
  );
}
