"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Mac } from "@/components/mac/mac";
import { Face } from "@/components/faces/face";
import { feel, onPickingUp, reactionTo, settle, shownMood, TEAM, unmoved, wakeUp, whileQuiet, type Moment, type Reaction } from "@/components/faces/feelings";
import { hoursText } from "@/game/rules/hours";
import { withTheirNames, type GameState, type Speaker, type Teammate } from "@/game/shapes";
import { clockFrom } from "./clock";
import { hintIn } from "./hint-words";
import { LANGUAGE_CODES } from "./language";
import { TalkIcon, HangUpIcon, KeyboardIcon } from "./icons";
import { storyCounter, storyHint, storyYes } from "./level-words";
import { nextStep } from "./next-step";
import type { CallSession, CallView, Caption } from "./session";

type DeskProps = {
  readonly view: CallView;
  readonly session: CallSession;
  readonly startsAt: string;
  readonly stoppedMinutesBefore: number;
};

const CAPTION_SIZES = ["36", "30", "25", "21", "18", "16"] as const;
const nameOf = ({ names }: Pick<CallView, "names">, speaker: Speaker): string => (speaker === "customer" ? "A customer" : names[speaker]);
const NOTE_LANGUAGES: Partial<Record<Caption["spokenIn"], string>> = { telugu: "Telugu", bengali: "Bengali", marathi: "Marathi" };

const speakerIn = ({ status, caption }: CallView): Speaker | null => (status === "speaking" && caption ? caption.who : null);

function statusText(view: CallView): string {
  if (view.status === "yourTurn") return "Your turn";
  if (view.status === "listening") return "Listening";
  const speaker = speakerIn(view);
  return speaker ? `${nameOf(view, speaker)} is speaking` : "One moment";
}

const isFull = ({ disk }: GameState): boolean => disk.logsGb + disk.otherGb >= disk.sizeGb;

function Orders({ state, stoppedMinutesBefore }: { readonly state: GameState; readonly stoppedMinutesBefore: number }) {
  const counter = storyCounter(state);
  if (counter) return <p className={counter.isGood ? "orders text-[#9be8bd]" : "orders"}>{counter.small} <b className={counter.isGood ? "" : "text-[#ffb9a3]"}>{counter.big}</b></p>;
  if (!isFull(state)) return <p className="orders text-[#9be8bd]"><b>Orders are</b> coming in</p>;
  const minutes = stoppedMinutesBefore + Math.floor(state.clock.elapsedSeconds / 60);
  return <p className="orders">No orders for <b className="text-[#ffb9a3]">{minutes} minutes</b></p>;
}

function doing(who: Teammate, speaker: Speaker | null): "speaking" | "playing a note" | "on mute" {
  if (who === speaker) return "speaking";
  return who === "divya" && speaker === "customer" ? "playing a note" : "on mute";
}

const QUIET_AFTER_MS = 14_000;
const QUIET_AGAIN_MS = 12_000;

function useReaction(view: CallView): Reaction | null {
  const [feeling, setFeeling] = useState(() => {
    const first = onPickingUp(view);
    return first ? feel(unmoved, first) : unmoved;
  });
  const before = useRef<Moment>(view);
  const quietTimes = useRef(0);
  const { shown } = feeling;
  useEffect(() => {
    const next = reactionTo(before.current, view);
    before.current = view;
    if (next) setFeeling((now) => feel(now, next));
  }, [view]);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setFeeling(settle), shown.milliseconds);
    return () => clearTimeout(timer);
  }, [shown]);
  useEffect(() => {
    if (view.status !== "yourTurn") return;
    let timer: ReturnType<typeof setTimeout>;
    const waitQuietly = (milliseconds: number) => {
      timer = setTimeout(() => {
        const next = whileQuiet(quietTimes.current, view);
        quietTimes.current += 1;
        if (next) setFeeling((now) => feel(now, next));
        waitQuietly(QUIET_AGAIN_MS);
      }, milliseconds);
    };
    const startOver = () => {
      clearTimeout(timer);
      setFeeling(wakeUp);
      waitQuietly(QUIET_AFTER_MS);
    };
    waitQuietly(QUIET_AFTER_MS);
    addEventListener("keydown", startOver);
    addEventListener("pointerdown", startOver);
    return () => {
      clearTimeout(timer);
      removeEventListener("keydown", startOver);
      removeEventListener("pointerdown", startOver);
    };
  }, [view]);
  return shown;
}

function People({ view, session }: Pick<DeskProps, "view" | "session">) {
  const speaker = view.teammateWaiting ?? speakerIn(view);
  const reaction = useReaction(view);
  return (
    <aside aria-label="On the call" className="people">
      {TEAM.map((who) => {
        const now = doing(who, speaker);
        const isSpeaking = now === "speaking";
        return (
          <figure key={who} data-who={who} data-live={now === "on mute" ? undefined : true} className="person">
            <Face who={who} mood={shownMood(who, { now: view, speaker, reaction })} isSpeaking={isSpeaking} loudness={session.loudness} />
            <figcaption>
              {nameOf(view, who)}
              <span className={now === "playing a note" ? "block text-[15px] font-medium leading-none" : "sr-only"}>{now}</span>
            </figcaption>
            <span aria-hidden className="voice"><i /><i /><i /><i /><i /><i /></span>
          </figure>
        );
      })}
    </aside>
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
      {front === "browser" && page?.page === "chart" ? <p>{`${page.title}: ${page.points.at(-1)?.value} of ${page.most}.`}</p> : null}
      {front === "browser" && page?.page === "table" ? (
        <ul>
          {page.rows.map(({ cells }, index) => (
            <li key={index}>{cells.map((cell, column) => `${page.columns[column]}: ${cell}`).join(", ")}</li>
          ))}
        </ul>
      ) : null}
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

type Question = { readonly keepsHours: number; readonly hasMore: boolean } | { readonly yes: string; readonly no: string };

function questionIn(view: CallView): Question | null {
  const story = view.state && view.status !== "thinking" ? storyYes(view.state) : null;
  if (story) return story;
  const [waiting, ...rest] = view.state?.pendingYes ?? [];
  if (waiting?.do !== "delete_logs" || view.status === "thinking") return null;
  return { keepsHours: waiting.keep_last_hours, hasMore: rest.length > 0 };
}

function WhatYesMeans({ question }: { readonly question: Question }) {
  if ("yes" in question) {
    return (
      <>
        <p id="if-yes" className="inline"><b>Yes</b> {question.yes}</p>{" "}
        <p id="if-no" className="inline"><b>No</b> {question.no}</p>
      </>
    );
  }
  const { keepsHours, hasMore } = question;
  return (
    <>
      <p id="if-yes" className="inline">
        <b>Yes</b> {keepsHours === 0 ? "deletes every log. Nothing is kept." : `keeps the last ${hoursText({ hours: keepsHours, language: "english" })} and deletes the older logs for good.`}
        {hasMore ? " Then he does the rest." : null}
      </p>{" "}
      <p id="if-no" className="inline"><b>No</b> deletes nothing.</p>
    </>
  );
}

function SureQuestion({ view, session, talk }: Pick<DeskProps, "view" | "session"> & TalkButton) {
  if (!questionIn(view)) return null;
  const isBusy = view.status === "listening";
  const answer = (words: "Yes" | "No") => {
    if (isBusy) return;
    session.type(words);
    talk.current?.focus();
  };
  return (
    <div role="group" aria-label="Selvam needs a yes or a no" className="sure">
      <strong className="text-[19px] leading-none">Say yes or no.</strong>
      <div className="flex gap-2">
        {(["Yes", "No"] as const).map((words) => (
          <button
            key={words}
            type="button"
            data-own-keys
            aria-disabled={isBusy}
            aria-describedby={words === "Yes" ? "if-yes" : "if-no"}
            onClick={() => answer(words)}
            className="min-h-[44px] flex-1 rounded-full bg-white px-4 text-[19px] font-bold text-[#17201f] aria-disabled:opacity-50"
          >
            {words}
          </button>
        ))}
      </div>
    </div>
  );
}

function useFittingText(text: string): React.RefObject<HTMLDivElement | null> {
  const slot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = slot.current;
    if (!element) return;
    const fit = () => {
      for (const size of CAPTION_SIZES) {
        element.dataset.size = size;
        if (element.scrollHeight <= element.clientHeight) return;
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    document.fonts.addEventListener("loadingdone", fit);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", fit);
    };
  }, [text]);
  return slot;
}

function Captions({ view }: Pick<DeskProps, "view">) {
  const { caption, before, heard } = view;
  const slot = useFittingText(caption ? `${caption.text}\n${caption.subtitle}` : "");
  const isTranslated = caption && caption.text !== caption.subtitle;
  const words = caption ? (
    <div key={caption.text} className="caption-words">
      <p data-slot="speaker" className="caption-who">{caption.who === "customer" ? `${nameOf(view, "customer")}, in ${NOTE_LANGUAGES[caption.spokenIn]}` : nameOf(view, caption.who)}</p>
      <p lang={LANGUAGE_CODES[caption.spokenIn]} className={`caption-text text-pretty ${caption.isWaiting ? "opacity-70" : ""}`}>
        {caption.text}
      </p>
      {isTranslated ? <p className="caption-subtitle text-pretty">{caption.subtitle}</p> : null}
    </div>
  ) : null;
  return (
    <div data-slot="captions" className="captions">
      <p className="caption-before">
        {before ? (
          <><span className="font-semibold">{nameOf(view, before.who)}:</span> {before.subtitle}</>
        ) : heard ? `You: ${heard}` : null}
      </p>
      <div ref={slot} data-slot="words" className="caption-slot">
        {caption?.isWaiting ? words : null}
        <div aria-live="polite" aria-atomic="true">{caption?.isWaiting ? null : words}</div>
      </div>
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
  if (mic !== "ready") return "Try the mic";
  return status === "listening" ? "Let go to send" : "Hold to talk";
}

function micAdvice({ mic, free }: CallView): string | null {
  if (free) return null;
  if (mic === "asking") return "Your browser is asking to use the mic. You can type while you decide.";
  if (mic === "refused") return "The mic is blocked or not plugged in. Allow it in the browser, or type below.";
  return null;
}

function WhatToSay({ view }: Pick<DeskProps, "view">) {
  const { state, status, hints, free, language } = view;
  if (!state || !hints || status !== "yourTurn" || state.pendingYes.length > 0) return null;
  const { why, say } = storyHint(state) ?? nextStep(state);
  const spoken = free ? "english" : language;
  return (
    <p key={why} data-slot="hint" className="hint">
      {why} {free ? "Type" : "Say"}: <b lang={LANGUAGE_CODES[spoken]}>“{withTheirNames(view.names, hintIn(say, spoken))}”</b>
    </p>
  );
}

function Controls({ view, session, talk }: Pick<DeskProps, "view" | "session"> & TalkButton) {
  const [typed, setTyped] = useState("");
  const isListening = view.status === "listening";
  const problem = view.problem ?? micAdvice(view);
  const question = questionIn(view);
  useEffect(() => talk.current?.focus(), [talk]);
  return (
    <footer className="controls">
      <div data-slot="notice" className="notice">
        <p role="status" className="mr-2 inline font-bold text-[#ffd76a]">{statusText(view)}</p>
        <p role="alert" className="inline text-[#ffb9a3]">{problem}</p>
        {view.canGoFree ? (
          <button type="button" data-own-keys onClick={session.goFree} className="ml-2 font-bold underline underline-offset-4">
            Carry on without Sarvam
          </button>
        ) : null}
        {question ? <div className={problem ? "sr-only" : "inline"}><WhatYesMeans question={question} /></div> : null}
        {problem ? null : <WhatToSay view={view} />}
      </div>
      <div className="buttons" data-free={view.free || undefined}>
        <button
          ref={talk}
          type="button"
          aria-disabled={view.free}
          data-listening={isListening || undefined}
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
          className="talk touch-none select-none"
        >
          <TalkIcon />
          {talkLabel(view)}
        </button>
        <form
          className="typing"
          onSubmit={(event) => {
            event.preventDefault();
            const text = typed.trim();
            if (text && session.type(text)) setTyped("");
          }}
        >
          <label title="Type instead">
            <KeyboardIcon />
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
            />
          </label>
        </form>
        <button type="button" data-own-keys aria-label="Hang up" title="Hang up" onClick={() => void session.hangUp()} className="hang-up">
          <HangUpIcon />
        </button>
      </div>
    </footer>
  );
}

export function Desk({ view, session, startsAt, stoppedMinutesBefore }: DeskProps) {
  const talk = useRef<HTMLButtonElement>(null);
  const { state } = view;
  const time = clockFrom(startsAt, state?.clock.elapsedSeconds ?? 0);
  useTalkKeys(session);
  return (
    <main className="call">
      <h1 className="sr-only">On a call with {view.names.karthik}, {view.names.selvam} and {view.names.divya}</h1>
      <div className="stage">
        <div className="laptop">
          <Mac screens={view.screens} page={view.page} messages={view.messages} front={view.front} hands={view.hands} time={time} />
        </div>
        <People view={view} session={session} />
      </div>
      <ScreenInWords view={view} />
      <Captions view={view} />
      <Controls view={view} session={session} talk={talk} />
      <header className="facts">
        <p className="sr-only">{time}</p>
        {state ? <Orders state={state} stoppedMinutesBefore={stoppedMinutesBefore} /> : null}
      </header>
      <SureQuestion view={view} session={session} talk={talk} />
    </main>
  );
}
