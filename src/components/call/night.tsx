"use client";

import { useEffect, useRef } from "react";
import { clockFrom } from "./clock";
import { DeskFilm } from "./desk-film";
import { LaptopIcon } from "./icons";
import { Invite } from "./invite";
import { callerWords } from "./level-words";
import { ProblemButton } from "./problems";
import type { CallSession, CallView } from "./session";
import { SettingsButton } from "./settings";

type NightProps = { readonly view: CallView; readonly session: CallSession };

function Asleep({ view, session }: NightProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || (event.code !== "Space" && event.key !== "Enter")) return;
      event.preventDefault();
      void session.wake();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [session]);
  return (
    <div className="asleep" style={{ visibility: view.phase === "waking" ? "hidden" : undefined }}>
      <h1 className="text-[clamp(64px,8vw,112px)] font-extrabold leading-none tabular-nums">2:46 AM</h1>
      <button type="button" className="mt-1 rounded-lg px-4 py-2 text-[22px] font-medium">
        Click anywhere
      </button>
    </div>
  );
}

function Ringing({ view, session, startsAt }: NightProps & { readonly startsAt: string }) {
  const open = useRef<HTMLButtonElement>(null);
  const isSecond = view.part === 2;
  useEffect(() => open.current?.focus(), []);
  return (
    <div className="ringing" style={{ visibility: view.phase === "connecting" ? "hidden" : undefined }}>
      <h1 className="text-[clamp(56px,6.4vw,96px)] font-extrabold leading-[.9] tabular-nums">{clockFrom(startsAt, view.ringsAtSeconds)}</h1>
      <div className="caller">
        <p className="text-[34px] font-bold leading-tight">{view.names.karthik} is calling{isSecond ? " again" : ""}</p>
        <p className="text-[24px] font-medium leading-snug">{callerWords(view)}</p>
      </div>
      {isSecond ? null : (
        <div className="picks">
          <ProblemButton view={view} session={session} />
          <SettingsButton view={view} session={session} />
        </div>
      )}
      <button ref={open} type="button" onClick={() => void session.pickUp()} aria-disabled={view.phase === "connecting" || view.making} className="lid">
        <LaptopIcon />
        Open the laptop
      </button>
      <p role="status" className="max-w-md text-[19px] font-semibold leading-tight text-[#ffd76a] empty:hidden">
        {view.making ? "Making a new level. This can take a few seconds." : view.note}
      </p>
      <p role="alert" className="min-h-7 max-w-md text-[20px] font-semibold leading-tight text-[#ffb9a3]">{view.problem}</p>
    </div>
  );
}

export function Night({ view, session, startsAt, ref }: NightProps & { readonly startsAt: string; readonly ref: React.Ref<HTMLElement> }) {
  const isAsleep = view.phase === "asleep" || view.phase === "waking";
  const isLanding = view.phase === "call";
  return (
    <main ref={ref} aria-hidden={isLanding || undefined} className="night" style={isLanding ? { position: "fixed", inset: 0 } : undefined} onClick={isAsleep ? () => void session.wake() : undefined}>
      <DeskFilm phase={view.phase} part={view.part} lidIsOpen={session.lidIsOpen} />
      {view.part === 1 && !isLanding ? <Invite session={session} /> : null}
      {isAsleep ? <Asleep view={view} session={session} /> : isLanding ? null : <Ringing view={view} session={session} startsAt={startsAt} />}
    </main>
  );
}

export function Quiet() {
  return <main className="min-h-dvh bg-black"><p className="sr-only">The call ends. Silence.</p></main>;
}
