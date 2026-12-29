"use client";

import { useRef } from "react";
import { LONGEST_OUTAGE, SHORTEST_OUTAGE } from "@/game/shapes/made";
import { isMainLanguage } from "@/game/shapes/talk";
import type { CallSession, CallView } from "./session";

const BUTTON = "rounded-full bg-black/45 px-5 pb-1 pt-2 text-[17px] font-semibold disabled:opacity-60 max-md:px-4 max-md:text-[16px]";

function OwnOutage({ view, session }: { readonly view: CallView; readonly session: CallSession }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" disabled={view.making} onClick={() => dialog.current?.showModal()} className={BUTTON}>
        Bring your own outage
      </button>
      <dialog ref={dialog} aria-labelledby="own-outage" className="name-editor">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const outage = new FormData(event.currentTarget).get("outage");
            if (typeof outage !== "string" || outage.trim().length < SHORTEST_OUTAGE) return;
            event.currentTarget.reset();
            dialog.current?.close();
            void session.make(outage.trim());
          }}
          className="grid gap-4"
        >
          <h2 id="own-outage" className="text-[29px] font-extrabold leading-none">Bring your own outage</h2>
          <label className="grid gap-1 text-[17px] font-medium">
            What broke, and what fixed it?
            <textarea name="outage" required minLength={SHORTEST_OUTAGE} maxLength={LONGEST_OUTAGE} rows={7} autoComplete="off" className="w-full min-w-0 resize-none rounded-[12px] bg-white px-4 pb-2 pt-3 text-[18px] font-medium leading-snug text-[#17201f]" />
          </label>
          <p className="text-[17px] font-semibold leading-snug text-[#ffd76a]">Don’t paste passwords, keys, names or private data. The text goes to Sarvam AI to make the level, and we don’t keep it.</p>
          <div className="flex gap-3">
            <button type="submit" className="talk h-[52px] flex-1 rounded-full px-6 pt-1">Make my level</button>
            <button type="button" onClick={() => dialog.current?.close()} className="rounded-full bg-white/15 px-5 pt-1 text-[18px] font-semibold">
              Cancel
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function MadeChoice({ view, session }: { readonly view: CallView; readonly session: CallSession }) {
  if (!isMainLanguage(view.language)) return null;
  return (
    <div className="max-w-full">
      <div className="flex flex-wrap items-center gap-2 max-md:justify-center">
        <button type="button" disabled={view.making} onClick={() => void session.make()} className={BUTTON}>
          Surprise me
        </button>
        <OwnOutage view={view} session={session} />
      </div>
      <p role="status" className="mt-2 max-w-md text-[17px] font-semibold leading-tight text-[#ffd76a] empty:hidden">
        {view.making ? "Making a new level. This can take a few seconds." : view.note}
      </p>
    </div>
  );
}
