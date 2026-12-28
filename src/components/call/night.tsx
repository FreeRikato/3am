"use client";

import { useEffect, useRef } from "react";
import type { Language } from "@/game/shapes";
import { clockFrom } from "./clock";
import { DeskFilm } from "./desk-film";
import { LaptopIcon } from "./icons";
import { loadFace } from "@/components/faces/face";
import { TEAM } from "@/components/faces/feelings";
import type { CallSession, CallView } from "./session";

const LANGUAGES: readonly { readonly id: Language; readonly name: string; readonly code: string }[] = [
  { id: "tamil", name: "தமிழ்", code: "ta" },
  { id: "hindi", name: "हिन्दी", code: "hi" },
  { id: "english", name: "English", code: "en" },
];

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
    <div className="flex flex-wrap items-end gap-x-6 gap-y-2 max-md:justify-center">
      <fieldset>
        <legend className="mb-1 text-[19px] font-medium max-md:sr-only">You will speak</legend>
        <div className="flex rounded-full bg-black/45 p-1">
          {LANGUAGES.map(({ id, name, code }) => (
            <label key={id} lang={code} className="cursor-pointer rounded-full px-5 pb-1 pt-2 text-[20px] font-semibold has-checked:bg-white has-checked:text-[#17201f] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-white">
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
        <p className="text-[34px] font-bold leading-tight">{isSecond ? "Karthik is calling again" : "Karthik is calling"}</p>
        <p className="text-[24px] font-medium leading-snug">{isSecond ? "The problem is coming back." : "The shop’s app is down."}</p>
      </div>
      {isSecond ? null : <Choices view={view} session={session} />}
      <button ref={open} type="button" onClick={() => void session.pickUp()} aria-disabled={view.phase === "connecting"} className="lid">
        <LaptopIcon />
        Open the laptop
      </button>
      <p role="alert" className="min-h-7 max-w-md text-[20px] font-semibold leading-tight text-[#ffb9a3]">{view.problem}</p>
    </div>
  );
}

export function Night({ view, session, startsAt }: NightProps & { readonly startsAt: string }) {
  const isAsleep = view.phase === "asleep" || view.phase === "waking";
  useEffect(() => {
    void Promise.allSettled(TEAM.map(loadFace));
  }, []);
  return (
    <main className="night" onClick={isAsleep ? () => void session.wake() : undefined}>
      <DeskFilm phase={view.phase} part={view.part} />
      {isAsleep ? <Asleep view={view} session={session} /> : <Ringing view={view} session={session} startsAt={startsAt} />}
    </main>
  );
}

export function Quiet() {
  return <main className="min-h-dvh bg-black"><p className="sr-only">The call ends. Silence.</p></main>;
}
