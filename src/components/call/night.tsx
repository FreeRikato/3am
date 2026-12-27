"use client";

import { useEffect, useRef } from "react";
import type { Language } from "@/game/shapes";
import { clockFrom } from "./clock";
import { Room } from "./room";
import type { CallSession, CallView } from "./session";

const LANGUAGES: readonly { readonly id: Language; readonly name: string; readonly code: string }[] = [
  { id: "tamil", name: "தமிழ்", code: "ta" },
  { id: "hindi", name: "हिन्दी", code: "hi" },
  { id: "english", name: "English", code: "en" },
];

type NightProps = { readonly view: CallView; readonly session: CallSession };

export function Asleep({ view, session }: NightProps) {
  const isWaking = view.phase === "waking";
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
    <main className="grid min-h-dvh select-none place-items-center bg-sleep" onClick={() => void session.wake()}>
      <h1 className="text-[clamp(72px,13vw,168px)] font-bold leading-none tabular-nums text-[#4a5276]">2:46 AM</h1>
      {isWaking ? null : (
        <button type="button" className="fixed bottom-10 rounded-lg px-4 py-2 text-[17px] text-[#8b93b5]">
          Click anywhere
        </button>
      )}
    </main>
  );
}

function Choices({ view, session }: NightProps) {
  return (
    <div className="mt-8 flex flex-wrap items-end justify-center gap-x-10 gap-y-5">
      <fieldset>
        <legend className="mb-2 text-[18px] text-soft">You will speak</legend>
        <div className="flex rounded-xl bg-night p-1">
          {LANGUAGES.map(({ id, name, code }) => (
            <label key={id} lang={code} className="cursor-pointer rounded-lg px-5 py-2 text-[20px] font-semibold text-soft has-checked:bg-cream has-checked:text-sky has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cream">
              <input type="radio" name="language" className="sr-only" checked={view.language === id} onChange={() => session.choose({ language: id })} />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex cursor-pointer items-center gap-3 rounded-xl py-3 text-[20px] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cream">
        <input type="checkbox" role="switch" className="peer sr-only" checked={view.hints} onChange={(event) => session.choose({ hints: event.target.checked })} />
        <span aria-hidden className="h-7 w-12 rounded-full bg-night p-1 transition-colors after:block after:size-5 after:rounded-full after:bg-soft after:transition-transform peer-checked:bg-lit peer-checked:after:translate-x-5 peer-checked:after:bg-sky" />
        Hints
      </label>
    </div>
  );
}

export function Ringing({ view, session, startsAt }: NightProps & { readonly startsAt: string }) {
  const pickUp = useRef<HTMLButtonElement>(null);
  const isSecond = view.part === 2;
  useEffect(() => pickUp.current?.focus(), []);
  return (
    <main className="relative grid min-h-dvh place-content-center justify-items-center px-5 py-8 text-center">
      <Room light={pickUp} />
      <h1 className="text-[clamp(72px,13vw,152px)] font-bold leading-none tabular-nums">{clockFrom(startsAt, view.ringsAtSeconds)}</h1>
      <p className="mt-6 text-[48px] font-bold leading-none text-lit">Karthik</p>
      <p className="calling mt-1 text-[24px] text-soft">{isSecond ? "calling again" : "calling"}</p>
      {isSecond ? null : <Choices view={view} session={session} />}
      <button
        ref={pickUp}
        type="button"
        onClick={() => void session.pickUp()}
        aria-disabled={view.phase === "connecting"}
        className="mt-9 rounded-xl bg-lit px-14 py-4 text-[26px] font-bold text-sky"
      >
        {view.phase === "connecting" ? "Connecting" : "Pick up"}
      </button>
      <p role="alert" className="mt-4 min-h-8 max-w-md text-[19px] text-alert">{view.problem}</p>
    </main>
  );
}

export function Quiet() {
  return <main className="min-h-dvh bg-black"><p className="sr-only">The call ends. Silence.</p></main>;
}
