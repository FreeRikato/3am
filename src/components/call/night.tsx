"use client";

import { useEffect, useRef } from "react";
import { clockFrom } from "./clock";
import { DeskFilm } from "./desk-film";
import { LaptopIcon } from "./icons";
import { Invite } from "./invite";
import { LANGUAGES } from "./language";
import { LevelChoice } from "./level-choice";
import { callerWords, MADE } from "./level-words";
import { MadeChoice } from "./made-choice";
import { NameEditor } from "./name-editor";
import type { CallSession, CallView } from "./session";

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

function Choices({ view, session }: NightProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 max-md:justify-center">
      <fieldset disabled={view.making || view.levelId === MADE} className="disabled:opacity-60">
        <legend className="mb-1 text-[19px] font-medium max-md:sr-only">You will speak</legend>
        <div className="languages">
          {LANGUAGES.map(({ id, name, code }) => (
            <label key={id} lang={code} className="cursor-pointer rounded-full px-4 pb-1 pt-2 text-[18px] font-semibold leading-tight has-checked:bg-white has-checked:text-[#17201f] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-white">
              <input type="radio" name="language" className="sr-only" checked={view.language === id} onChange={() => session.choose({ language: id })} />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex cursor-pointer items-center gap-3 rounded-full py-2 text-[20px] font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-white">
        <input type="checkbox" role="switch" className="peer sr-only" checked={view.hints} onChange={(event) => session.choose({ hints: event.target.checked })} />
        <span aria-hidden className="h-7 w-12 rounded-full bg-black/45 p-1 transition-colors after:block after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-[#1f9d57] peer-checked:after:translate-x-5" />
        Hints
      </label>
      <NameEditor names={view.names} onChange={(names) => session.choose({ names })} />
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
      {isSecond ? null : <LevelChoice view={view} session={session} />}
      {isSecond ? null : <MadeChoice view={view} session={session} />}
      {isSecond ? null : <Choices view={view} session={session} />}
      <button ref={open} type="button" onClick={() => void session.pickUp()} aria-disabled={view.phase === "connecting" || view.making} className="lid">
        <LaptopIcon />
        Open the laptop
      </button>
      <p role="alert" className="min-h-7 max-w-md text-[20px] font-semibold leading-tight text-[#ffb9a3]">{view.problem}</p>
    </div>
  );
}

export function Night({ view, session, startsAt }: NightProps & { readonly startsAt: string }) {
  const isAsleep = view.phase === "asleep" || view.phase === "waking";
  return (
    <main className="night" onClick={isAsleep ? () => void session.wake() : undefined}>
      <DeskFilm phase={view.phase} part={view.part} />
      {view.part === 1 ? <Invite session={session} /> : null}
      {isAsleep ? <Asleep view={view} session={session} /> : <Ringing view={view} session={session} startsAt={startsAt} />}
    </main>
  );
}

export function Quiet() {
  return <main className="min-h-dvh bg-black"><p className="sr-only">The call ends. Silence.</p></main>;
}
