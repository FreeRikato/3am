"use client";

import { useRef, useState } from "react";
import type { LevelId } from "@/game/shapes";
import { LONGEST_OUTAGE, SHORTEST_OUTAGE } from "@/game/shapes/made";
import { isMainLanguage } from "@/game/shapes/talk";
import { NoteIcon } from "./icons";
import { FIRST_LEVEL, LEVELS, MADE } from "./level-words";
import type { CallSession, CallView } from "./session";

const COMPLAINTS: Record<LevelId, string> = {
  "level-1": "I press Pay and it says something went wrong.",
  "level-2": "The app just keeps spinning.",
  "level-3": "I ordered once. My money went twice.",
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
        <textarea autoFocus name="outage" required minLength={SHORTEST_OUTAGE} maxLength={LONGEST_OUTAGE} rows={6} autoComplete="off" className="note note-yellow resize-none p-5 text-[19px] font-medium leading-snug" />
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
      <dialog ref={dialog} aria-labelledby="problems" onClose={() => setIsWriting(false)} className="sheet">
        {isWriting ? (
          <OwnOutage onMake={make} onBack={() => setIsWriting(false)} />
        ) : (
          <div className="grid gap-5">
            <h2 id="problems" className="text-[32px] font-extrabold leading-none">What broke tonight?</h2>
            <ul role="list" className="notes">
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
                    className="note note-peach"
                  >
                    <span className="note-name">{name}</span>
                    <span id={`${id}-says`} className="note-says">“{COMPLAINTS[id]}”</span>
                  </button>
                </li>
              ))}
              <li>
                <button type="button" disabled={!canMake} aria-label="Surprise me" aria-describedby="surprise-says" onClick={() => make()} className="note note-mint">
                  <span className="note-name">Surprise me</span>
                  <span id="surprise-says" className="note-says">AI makes up a new one. You get one a day.</span>
                </button>
              </li>
              <li>
                <button type="button" disabled={!canMake} aria-label="Bring your own outage" aria-describedby="own-says" onClick={() => setIsWriting(true)} className="note note-yellow">
                  <span className="note-name">Bring your own outage</span>
                  <span id="own-says" className="note-says">Turn a bad night at work into a level.</span>
                </button>
              </li>
            </ul>
            {isMainLanguage(view.language) ? null : <p className="text-[17px] font-medium text-[#ffd76a]">New levels can be made in Tamil, Hindi and English for now.</p>}
            <button type="button" onClick={() => dialog.current?.close()} className="justify-self-start rounded-full bg-white/15 px-6 pb-2 pt-3 text-[18px] font-semibold">Close</button>
          </div>
        )}
      </dialog>
    </>
  );
}
