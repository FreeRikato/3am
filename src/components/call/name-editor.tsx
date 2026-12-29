"use client";

import { useRef, useState } from "react";
import { LONGEST_NAME, OUR_NAMES, teammateSchema, teamNamesSchema, type TeamNames, type Teammate } from "@/game/shapes";

const JOBS: Record<Teammate, string> = { karthik: "Calls you, talks to the client", selvam: "Fixes the server", divya: "Hears from customers" };

type NameEditorProps = { readonly names: TeamNames; readonly onChange: (names: TeamNames) => void };

export function NameEditor({ names, onChange }: NameEditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [problem, setProblem] = useState("");
  const save = (form: FormData) => {
    const typed = teamNamesSchema.safeParse(Object.fromEntries(form));
    if (!typed.success) return setProblem("Use three different names, with letters only.");
    onChange(typed.data);
    dialog.current?.close();
  };
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setProblem("");
          dialog.current?.showModal();
        }}
        className="rounded-full bg-black/45 px-5 pb-1 pt-2 text-[18px] font-semibold"
      >
        Name your team
      </button>
      <dialog ref={dialog} aria-labelledby="name-your-team" className="name-editor">
        <form
          key={Object.values(names).join()}
          onSubmit={(event) => {
            event.preventDefault();
            save(new FormData(event.currentTarget));
          }}
          className="grid gap-4"
        >
          <h2 id="name-your-team" className="text-[29px] font-extrabold leading-none">Name your team</h2>
          {teammateSchema.options.map((who) => (
            <label key={who} className="grid gap-1 text-[17px] font-medium">
              {JOBS[who]}
              <input name={who} defaultValue={names[who]} maxLength={LONGEST_NAME} required autoComplete="off" className="rounded-[12px] bg-white px-4 pb-1 pt-2 text-[22px] font-bold text-[#17201f]" />
            </label>
          ))}
          <p role="alert" className="min-h-6 text-[17px] font-semibold text-[#ffb9a3]">{problem}</p>
          <div className="flex gap-3">
            <button type="submit" className="talk h-[52px] flex-1 rounded-full px-6 pt-1">Save</button>
            <button
              type="button"
              onClick={() => {
                onChange(OUR_NAMES);
                dialog.current?.close();
              }}
              className="rounded-full bg-white/15 px-5 pt-1 text-[18px] font-semibold"
            >
              Use ours
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
