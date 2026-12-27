"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Mac } from "@/components/mac/mac";
import { hoursText } from "@/game/rules/hours";
import type { GameState, Speaker } from "@/game/shapes";
import { clockFrom } from "./clock";
import { LANGUAGE_CODES } from "./language";
import { Room } from "./room";
import type { CallSession, CallView, Caption } from "./session";

type DeskProps = {
  readonly view: CallView;
  readonly session: CallSession;
  readonly startsAt: string;
  readonly stoppedMinutesBefore: number;
};

const LONG_CAPTION = 90;
const NAMES: Record<Speaker, string> = { karthik: "Karthik", selvam: "Selvam", divya: "Divya", customer: "A customer" };
const NOTE_LANGUAGES: Partial<Record<Caption["spokenIn"], string>> = { telugu: "Telugu", bengali: "Bengali", marathi: "Marathi" };
const ON_THE_PHONE = ["karthik", "divya"] as const;

const speakerIn = ({ status, caption }: CallView): Speaker | null => (status === "speaking" && caption ? caption.who : null);

function statusText(view: CallView): string {
  if (view.status === "yourTurn") return "Your turn";
  if (view.status === "listening") return "Listening";
  const speaker = speakerIn(view);
  return speaker ? `${NAMES[speaker]} is speaking` : "One moment";
}

function whoIsHere(speaker: Speaker | null): string {
  if (speaker === "customer") return "Divya is playing a voice note. Karthik is on mute";
  const quiet = ON_THE_PHONE.filter((who) => who !== speaker).map((who) => NAMES[who]);
  const onMute = `${quiet.join(" and ")} ${quiet.length === 1 ? "is" : "are"} on mute`;
  return speaker ? `${NAMES[speaker]} is speaking. ${onMute}` : onMute;
}

const isFull = ({ disk }: GameState): boolean => disk.logsGb + disk.otherGb >= disk.sizeGb;

function Orders({ state, stoppedMinutesBefore }: { readonly state: GameState; readonly stoppedMinutesBefore: number }) {
  if (!isFull(state)) return <p className="font-semibold text-lit">Orders are coming in</p>;
  const minutes = stoppedMinutesBefore + Math.floor(state.clock.elapsedSeconds / 60);
  return <p className="font-semibold text-alert">No orders for {minutes} minutes</p>;
}

function phoneText(who: Speaker, speaker: Speaker | null): string {
  if (who === speaker) return "speaking";
  return who === "divya" && speaker === "customer" ? "playing a note" : "on mute";
}

function TeamPhone({ time, speaker }: { readonly time: string; readonly speaker: Speaker | null }) {
  return (
    <aside aria-label="Also on the call" className="hidden w-[148px] shrink-0 -rotate-2 self-end rounded-[22px] border-[7px] border-[#080b1c] bg-[#fff6df] px-2 pb-3 pt-3 text-center text-sky shadow-[0_0_60px_rgb(239_182_95/.35)] xl:block">
      <p className="text-[15px] tabular-nums">{time}</p>
      {ON_THE_PHONE.map((who) => (
        <p key={who} className={`mt-2 rounded-[10px] px-1 py-1.5 text-[21px] font-bold leading-tight ${phoneText(who, speaker) === "on mute" ? "" : "bg-lit"}`}>
          {NAMES[who]}
          <span className="block text-[14px] font-normal">{phoneText(who, speaker)}</span>
        </p>
      ))}
    </aside>
  );
}

function Laptop({ children, frame }: { readonly children: ReactNode; readonly frame: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div className="laptop min-w-0">
      <div ref={frame} className="overflow-hidden rounded-t-[16px] border-[9px] border-[#080b1c] bg-[#080b1c] shadow-[0_0_90px_rgb(239_182_95/.28)] max-md:rounded-none max-md:border-x-0">
        {children}
      </div>
      <div className="mx-[-3.5%] h-[13px] rounded-b-[14px] bg-[linear-gradient(#59618c,#2b3158)] max-md:hidden" />
    </div>
  );
}

function ScreenInWords({ view }: { readonly view: CallView }) {
  const { page, screens, messages, front } = view;
  const last = screens.findLast((screen) => !screen.isRunning);
  return (
    <section aria-label="Selvam's screen, in words" className="sr-only">
      {front === "desktop" ? <p>Nothing is open yet.</p> : null}
      {front === "terminal" && last ? <pre>{`He ran: ${last.command}\n${last.output}`}</pre> : null}
      {front === "chat" && messages.length > 0 ? <p>Team chat: {messages.at(-1)}</p> : null}
      {front === "browser" && page?.page === "shop" ? <p>The shop page says: {page.message}</p> : null}
      {front === "browser" && page?.page === "graphs" ? <p>The disk graph is at {page.diskPercent} percent.</p> : null}
      {front === "browser" && page?.page === "releases" ? (
        <ul>
          {page.releases.map(({ name, when, note, live }) => (
            <li key={name}>{`${name}, ${when}. ${note}${live ? " Live now." : ""}`}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

type TalkButton = { readonly talk: React.RefObject<HTMLButtonElement | null> };

function SureQuestion({ view, session, talk }: Pick<DeskProps, "view" | "session"> & TalkButton) {
  const [waiting, ...rest] = view.state?.pendingYes ?? [];
  if (waiting?.do !== "delete_logs" || view.status === "thinking") return null;
  const hours = waiting.keep_last_hours;
  const isBusy = view.status === "listening";
  const answer = (words: "Yes" | "No") => {
    if (isBusy) return;
    session.type(words);
    talk.current?.focus();
  };
  return (
    <div role="group" aria-label="Selvam needs a yes or a no" className="mx-auto mb-2 flex w-fit items-center gap-x-5 gap-y-2 rounded-lg bg-alert px-4 py-2 text-left text-[18px] leading-snug text-[#2a1420] max-md:flex-wrap max-md:text-[16px]">
      <div>
        <strong>Say yes or no.</strong>
        <p id="if-yes">
          If you say yes, {hours === 0 ? "he will delete every log. Nothing is kept." : `he will keep the last ${hoursText({ hours, language: "english" })} and delete the older logs for good.`}
          {rest.length > 0 ? " Then he does the rest of your order." : null}
        </p>
        <p id="if-no">If you say no, he deletes nothing.</p>
      </div>
      <div className="flex shrink-0 gap-3">
        {(["Yes", "No"] as const).map((words) => (
          <button
            key={words}
            type="button"
            data-own-keys
            aria-disabled={isBusy}
            aria-describedby={words === "Yes" ? "if-yes" : "if-no"}
            onClick={() => answer(words)}
            className="min-h-[44px] min-w-[72px] rounded-lg bg-[#2a1420] px-5 text-[18px] font-bold text-cream aria-disabled:opacity-50"
          >
            {words}
          </button>
        ))}
      </div>
    </div>
  );
}

function SaidBefore({ who, subtitle }: Caption) {
  return (
    <p className="mx-auto mb-1 line-clamp-2 max-w-[900px] text-pretty text-[17px] leading-snug text-soft max-md:text-[15px]">
      <span className="font-semibold">{NAMES[who]}:</span> {subtitle}
    </p>
  );
}

function Captions({ view, session, talk }: Pick<DeskProps, "view" | "session"> & TalkButton) {
  const { caption, before, heard } = view;
  const isTranslated = caption && caption.text !== caption.subtitle;
  const words = caption ? (
    <>
      <p className="mt-0.5 text-[17px] font-semibold leading-tight text-lit">{caption.who === "customer" ? `${NAMES.customer}, in ${NOTE_LANGUAGES[caption.spokenIn]}` : NAMES[caption.who]}</p>
      <p lang={LANGUAGE_CODES[caption.spokenIn]} className={`text-balance font-bold leading-[1.28] ${caption.text.length > LONG_CAPTION ? "text-[clamp(18px,1.9vw,28px)]" : "text-[clamp(22px,2.5vw,36px)]"} ${caption.isWaiting ? "text-soft" : ""}`}>
        {caption.text}
      </p>
      {isTranslated ? <p className="mt-1 text-pretty text-[clamp(16px,1.35vw,20px)] text-soft">{caption.subtitle}</p> : null}
    </>
  ) : null;
  return (
    <div className="mx-auto flex min-h-[150px] w-full max-w-[1100px] flex-col justify-center px-5 py-2.5 text-center max-md:min-h-[128px]">
      <SureQuestion view={view} session={session} talk={talk} />
      {heard ? <p className="mb-1 truncate text-[17px] text-soft">You: {heard}</p> : null}
      {before ? <SaidBefore {...before} /> : null}
      {caption?.isWaiting ? words : null}
      <div aria-live="polite" aria-atomic="true">{caption?.isWaiting ? null : words}</div>
    </div>
  );
}

const isOwnKey = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && target.matches("input, [data-own-keys]");

function useTalkKeys(session: CallSession) {
  useEffect(() => {
    const isTalk = (event: KeyboardEvent) => (event.code === "Space" || event.key === "Enter") && !isOwnKey(event.target);
    const down = (event: KeyboardEvent) => {
      if (!isTalk(event)) return;
      event.preventDefault();
      if (!event.repeat) session.startTalking();
    };
    const up = (event: KeyboardEvent) => {
      if (isTalk(event)) event.preventDefault();
      if (event.code === "Space" || event.key === "Enter") session.stopTalking();
    };
    const stop = () => session.stopTalking();
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", stop);
    addEventListener("pointerup", stop);
    addEventListener("pointercancel", stop);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", stop);
      removeEventListener("pointerup", stop);
      removeEventListener("pointercancel", stop);
    };
  }, [session]);
}

function talkLabel({ mic, status, free }: CallView): string {
  if (free) return "Typing only";
  if (mic === "asking") return "Allow the mic";
  if (mic !== "ready") return "Try the mic again";
  return status === "listening" ? "Let go to send" : "Hold to talk";
}

function micAdvice({ mic, free }: CallView): string | null {
  if (free) return null;
  if (mic === "asking") return "Your browser is asking to use the mic. You can type while you decide.";
  if (mic === "refused") return "The mic is blocked. Allow it in the browser, or type below.";
  return null;
}

function Controls({ view, session, talk }: Pick<DeskProps, "view" | "session"> & TalkButton) {
  const [typed, setTyped] = useState("");
  const isBusy = view.status === "thinking";
  const isListening = view.status === "listening";
  const problem = view.problem ?? micAdvice(view);
  useEffect(() => talk.current?.focus(), [talk]);
  return (
    <footer className={`border-t-4 px-[clamp(16px,5vw,72px)] pb-5 pt-3 transition-colors ${isBusy ? "border-[#2c3566] bg-night/90" : "border-lit bg-[#19214a]/95"}`}>
      <div className="flex min-h-[34px] flex-wrap items-center gap-x-4 text-[19px]">
        <p role="status" className="font-semibold text-lit">{statusText(view)}</p>
        <p role="alert" className="text-alert">{problem}</p>
        {view.canGoFree ? (
          <button type="button" data-own-keys onClick={session.goFree} className="font-semibold text-cream underline underline-offset-4">
            Carry on without Sarvam
          </button>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-3">
        <button
          ref={talk}
          type="button"
          aria-disabled={view.free}
          onPointerDown={(event) => {
            event.preventDefault();
            talk.current?.focus();
            session.startTalking();
          }}
          onClick={(event) => {
            if (event.detail !== 0) return;
            if (isListening) session.stopTalking();
            else session.startTalking();
          }}
          className={`min-w-[210px] touch-none select-none rounded-xl px-7 py-3 text-[21px] font-bold text-sky aria-disabled:opacity-50 max-md:flex-1 ${isListening ? "bg-cream" : "bg-lit"}`}
        >
          {talkLabel(view)}
        </button>
        <form
          className="min-w-0 flex-1 max-md:order-3 max-md:basis-full"
          onSubmit={(event) => {
            event.preventDefault();
            const text = typed.trim();
            if (text && session.type(text)) setTyped("");
          }}
        >
          <input
            value={typed}
            onChange={(event) => {
              session.stillHere();
              setTyped(event.target.value);
            }}
            aria-label="Or type it"
            placeholder="Or type it"
            autoComplete="off"
            maxLength={500}
            className="h-full min-h-[52px] w-full rounded-xl border border-[#7e8dc9] bg-sky px-5 text-[20px] placeholder:text-soft"
          />
        </form>
        <button type="button" data-own-keys onClick={() => void session.hangUp()} className="rounded-xl bg-alert px-6 py-3 text-[20px] font-bold text-[#2a1420]">
          Hang up
        </button>
      </div>
    </footer>
  );
}

export function Desk({ view, session, startsAt, stoppedMinutesBefore }: DeskProps) {
  const laptop = useRef<HTMLDivElement>(null);
  const talk = useRef<HTMLButtonElement>(null);
  const { state } = view;
  const onThePhone = view.teammateWaiting ?? speakerIn(view);
  const time = clockFrom(startsAt, state?.clock.elapsedSeconds ?? 0);
  useTalkKeys(session);
  return (
    <main className="grid h-dvh min-h-[560px] grid-rows-[auto_minmax(0,1fr)_auto_auto]">
      <h1 className="sr-only">On a call with Karthik, Selvam and Divya</h1>
      <Room light={laptop} withSelvam />
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 whitespace-nowrap px-[clamp(16px,3vw,44px)] py-3 text-[20px] max-md:py-2 max-md:text-[18px]">
        <p className="tabular-nums">{time}</p>
        <p className="text-[16px] text-soft max-md:order-3 max-md:basis-full max-md:text-[14px] xl:hidden">{whoIsHere(onThePhone)}</p>
        {state ? <Orders state={state} stoppedMinutesBefore={stoppedMinutesBefore} /> : null}
      </header>
      <div className="desk flex items-end justify-center gap-10 max-md:items-start">
        <Laptop frame={laptop}>
          <Mac screens={view.screens} page={view.page} messages={view.messages} front={view.front} hands={view.hands} time={time} />
        </Laptop>
        <TeamPhone time={time} speaker={onThePhone} />
      </div>
      <ScreenInWords view={view} />
      <Captions view={view} session={session} talk={talk} />
      <Controls view={view} session={session} talk={talk} />
    </main>
  );
}
