"use client";

import { useRef, useState, type RefObject } from "react";
import { Face } from "@/components/faces/face";
import { LONGEST_NAME, OUR_NAMES, teammateSchema, teamNamesSchema, type Teammate } from "@/game/shapes";
import { SettingsIcon } from "./icons";
import { LANGUAGES } from "./language";
import { MADE } from "./level-words";
import type { CallSession, CallView } from "./session";

const JOBS: Record<Teammate, string> = { karthik: "Calls you, talks to the client", selvam: "Fixes the server", divya: "Hears from customers" };
const silence = () => 0;

type SettingsProps = { readonly view: CallView; readonly session: CallSession };

function Languages({ view, session }: SettingsProps) {
  const isFixed = view.making || view.levelId === MADE;
  return (
    <fieldset disabled={isFixed} className="min-w-0">
      <legend className="sheet-title">You speak</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {LANGUAGES.map(({ id, name, code, english }) => (
          <label key={id} className="language">
            <input type="radio" name="language" aria-label={name} className="sr-only" checked={view.language === id} onChange={() => session.choose({ language: id })} />
            <span lang={code} className="text-[21px] font-bold leading-tight">{name}</span>
            {name === english ? null : <span className="text-[15px] font-medium leading-tight opacity-75">{english}</span>}
          </label>
        ))}
      </div>
      {isFixed ? <p className="mt-2 text-[17px] font-medium text-[#ffd76a]">Your new level is made in this language. Pick another problem to change it.</p> : null}
    </fieldset>
  );
}

function Hints({ view, session }: SettingsProps) {
  return (
    <label className="flex cursor-pointer items-center gap-4 rounded-[12px] has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-white">
      <span className="grid flex-1">
        <span className="text-[21px] font-bold leading-tight">Hints</span>
        <span className="text-[17px] font-medium leading-snug opacity-80">Tells you what to say next. Playing without them scores more.</span>
      </span>
      <input type="checkbox" role="switch" aria-label="Hints" className="peer sr-only" checked={view.hints} onChange={(event) => session.choose({ hints: event.target.checked })} />
      <span aria-hidden className="h-8 w-14 shrink-0 rounded-full bg-white/20 p-1 transition-colors after:block after:size-6 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-[#1f9d57] peer-checked:after:translate-x-6" />
    </label>
  );
}

function Team({ names, problem }: { readonly names: CallView["names"]; readonly problem: string }) {
  const [edited, setEdited] = useState<Teammate | null>(null);
  return (
    <fieldset className="min-w-0">
      <legend className="sheet-title">Your team</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {teammateSchema.options.map((who) => (
          <label key={who} className="teammate">
            <span className="teammate-face"><Face who={who} mood={edited === who ? "eager" : "calm"} isSpeaking={false} loudness={silence} /></span>
            <span className="grid min-w-0 flex-1 gap-1">
              <input
                name={who}
                aria-label={JOBS[who]}
                defaultValue={names[who]}
                maxLength={LONGEST_NAME}
                required
                autoComplete="off"
                onFocus={() => setEdited(who)}
                onBlur={() => setEdited(null)}
                className="w-full rounded-[10px] bg-white px-3 pb-1 pt-2 text-[20px] font-bold text-[#17201f]"
              />
              <span className="text-[15px] font-medium leading-tight opacity-80">{JOBS[who]}</span>
            </span>
          </label>
        ))}
      </div>
      <p role="alert" className="mt-2 text-[17px] font-semibold text-[#ffb9a3] empty:hidden">{problem}</p>
    </fieldset>
  );
}

function Sheet({ view, session, dialog }: SettingsProps & { readonly dialog: RefObject<HTMLDialogElement | null> }) {
  const [problem, setProblem] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const typed = teamNamesSchema.safeParse(Object.fromEntries(teammateSchema.options.map((who) => [who, new FormData(event.currentTarget).get(who)])));
        if (!typed.success) return setProblem("Use three different names, with letters only.");
        session.choose({ names: typed.data });
        dialog.current?.close();
      }}
      className="grid gap-6"
    >
      <h2 id="settings" className="text-[32px] font-extrabold leading-none">Settings</h2>
      <Languages view={view} session={session} />
      <Hints view={view} session={session} />
      <Team key={Object.values(view.names).join()} names={view.names} problem={problem} />
      <div className="sheet-actions">
        <button type="submit" className="talk h-[54px] flex-1 rounded-full px-6 pt-1">Done</button>
        <button
          type="button"
          onClick={() => {
            setProblem("");
            session.choose({ names: OUR_NAMES });
          }}
          className="rounded-full bg-white/15 px-5 pt-1 text-[18px] font-semibold"
        >
          Reset names
        </button>
      </div>
    </form>
  );
}

export function SettingsButton({ view, session }: SettingsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const spoken = LANGUAGES.find(({ id }) => id === view.language);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
          dialog.current?.showModal();
        }}
        className="pick"
      >
        <SettingsIcon />
        <span className="pick-words">
          <span className="pick-now">You speak <span lang={spoken?.code}>{spoken?.name}</span></span>
          <span className="pick-more">Settings: language, hints, names</span>
        </span>
      </button>
      <dialog ref={dialog} aria-labelledby="settings" onClose={() => setIsOpen(false)} className="sheet mat">
        {isOpen ? <Sheet view={view} session={session} dialog={dialog} /> : null}
      </dialog>
    </>
  );
}
