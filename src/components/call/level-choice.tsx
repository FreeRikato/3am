import { FIRST_LEVEL, LEVELS } from "./level-words";
import type { CallSession, CallView } from "./session";

export function LevelChoice({ view, session }: { readonly view: CallView; readonly session: CallSession }) {
  return (
    <fieldset className="min-w-0 max-w-full">
      <legend className="mb-1 text-[19px] font-medium max-md:sr-only">Tonight’s problem</legend>
      <div className="flex flex-wrap rounded-[26px] bg-black/45 p-1 max-md:justify-center">
        {LEVELS.map(({ id, name }) => (
          <label key={id} className="cursor-pointer whitespace-nowrap rounded-full px-4 pb-1 pt-2 text-[17px] font-semibold has-checked:bg-white has-checked:text-[#17201f] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-white max-md:px-2.5 max-md:text-[15px]">
            <input type="radio" name="level" className="sr-only" checked={(view.levelId ?? FIRST_LEVEL) === id} onChange={() => session.choose({ levelId: id })} />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
