"use client";

import { useRef, useState } from "react";
import type { LevelId } from "@/game/shapes";
import { LONGEST_OUTAGE, SHORTEST_OUTAGE } from "@/game/shapes/made";
import { isMainLanguage } from "@/game/shapes/talk";
import { BrokenPhone } from "./broken-phone";
import { CloseIcon, NoteIcon } from "./icons";
import { FIRST_LEVEL, LEVELS, MADE } from "./level-words";
import type { CallSession, CallView } from "./session";

const WHAT_HAPPENS: Record<LevelId, string> = {
  "level-1": "Every payment fails.",
  "level-2": "The app opens, then spins.",
  "level-3": "One order, two payments.",
};

type ProblemsProps = { readonly view: CallView; readonly session: CallSession };

function OwnOutage({ onMake, onBack }: { readonly onMake: (outage: string) => void; readonly onBack: () => void }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const outage = new FormData(event.currentTarget).get("outage");
        if (typeof outage === "string" && outage.trim().length >= SHORTEST_OUTAGE) onMake(outage.trim());
      }}
      className="grid gap-4"
    >
      <h2 id="problems" className="text-[32px] font-extrabold leading-none">Bring your own outage</h2>
      <label className="grid gap-2 text-[19px] font-medium">
        What broke, and what fixed it?
        <textarea autoFocus name="outage" required minLength={SHORTEST_OUTAGE} maxLength={LONGEST_OUTAGE} rows={6} autoComplete="off" className="own-outage" />
      </label>
      <p className="text-[17px] font-medium leading-snug text-[#ffd76a]">Don’t paste passwords, keys, names or private data. The text goes to Sarvam AI to make the level, and we don’t keep it.</p>
      <div className="sheet-actions">
        <button type="submit" className="talk h-[54px] flex-1 rounded-full px-6 pt-1">Make my level</button>
        <button type="button" onClick={onBack} className="rounded-full bg-white/15 px-5 pt-1 text-[18px] font-semibold">Back</button>
      </div>
    </form>
  );
}

export function ProblemButton({ view, session }: ProblemsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isWriting, setIsWriting] = useState(false);
  const now = view.levelId ?? FIRST_LEVEL;
  const canMake = isMainLanguage(view.language) && !view.making;
  const make = (outage?: string) => {
    dialog.current?.close();
    void session.make(outage);
  };
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="pick">
        <NoteIcon />
        <span className="pick-words">
          <span className="pick-now">{now === MADE ? "A new one, made for you" : LEVELS.find(({ id }) => id === now)?.name}</span>
          <span className="pick-more">Change problem</span>
        </span>
      </button>
      <dialog ref={dialog} aria-labelledby="problems" onClose={() => setIsWriting(false)} className="sheet mat">
        {isWriting ? (
          <OwnOutage onMake={make} onBack={() => setIsWriting(false)} />
        ) : (
          <>
            <div className="flex items-center justify-between gap-4">
              <h2 id="problems" className="text-[34px] font-extrabold leading-none max-md:text-[26px]">What broke tonight?</h2>
              <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="close"><CloseIcon /></button>
            </div>
            <ul role="list" className="phones">
              {LEVELS.map(({ id, name }) => (
                <li key={id}>
                  <button
                    type="button"
                    aria-label={name}
                    aria-describedby={`${id}-says`}
                    aria-pressed={now === id}
                    onClick={() => {
                      session.choose({ levelId: id });
                      dialog.current?.close();
                    }}
                    className="problem"
                  >
                    <BrokenPhone level={id} />
                    <span className="problem-words">
                      <span className="problem-name">{name}</span>
                      <span id={`${id}-says`} className="problem-says">{WHAT_HAPPENS[id]}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="make">
              <p className="make-note">{isMainLanguage(view.language) ? "Or make a new one, once a day." : "New problems can be made in Tamil, Hindi and English for now."}</p>
              <button type="button" disabled={!canMake} aria-describedby="surprise-says" aria-label="Surprise me" onClick={() => make()} className="make-choice">
                <span className="make-name">Surprise me</span>
                <span id="surprise-says">The AI invents one</span>
              </button>
              <button type="button" disabled={!canMake} aria-describedby="own-says" aria-label="Bring your own outage" onClick={() => setIsWriting(true)} className="make-choice">
                <span className="make-name">Bring your own outage</span>
                <span id="own-says">Replay a bad night at work</span>
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
