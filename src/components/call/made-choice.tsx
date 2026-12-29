import { isMainLanguage } from "@/game/shapes/talk";
import type { CallSession, CallView } from "./session";

const BUTTON = "rounded-full bg-black/45 px-5 pb-1 pt-2 text-[17px] font-semibold aria-pressed:bg-white aria-pressed:text-[#17201f] disabled:opacity-60 max-md:px-4 max-md:text-[16px]";

export function MadeChoice({ view, session }: { readonly view: CallView; readonly session: CallSession }) {
  if (!isMainLanguage(view.language)) return null;
  return (
    <div className="max-w-full">
      <div className="flex flex-wrap items-center gap-2 max-md:justify-center">
        <button type="button" disabled={view.making} onClick={() => void session.make()} className={BUTTON}>
          Surprise me
        </button>
      </div>
      <p role="status" className="mt-2 max-w-md text-[17px] font-semibold leading-tight text-[#ffd76a] empty:hidden">
        {view.making ? "Making a new level. This can take half a minute." : view.note}
      </p>
    </div>
  );
}
