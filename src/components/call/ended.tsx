"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Board } from "./board";
import { clockFrom } from "./clock";
import { LANGUAGE_CODES } from "./language";
import { MADE, storyEnding } from "./level-words";
import { ShareScore } from "./share";
import type { CallReview, CallSession, CallView, Ending } from "./session";

type EndedProps = { readonly view: CallView; readonly session: CallSession; readonly startsAt: string };

const HABITS = { look_first: "Look before touching", what_changed: "Ask what changed", fix_safely: "Fix safely", explain: "Explain clearly" } as const;
const SHOWN = { yes: "Yes", no: "Not this time", not_yet: "No chance yet" } as const;
const SHOWN_COLORS = { yes: "text-[#9be8bd]", no: "text-[#ffb9a3]", not_yet: "opacity-75" } as const;

function describe({ outcome, stars }: Ending): { readonly title: string; readonly next: string } {
  if (outcome === "lost") return { title: "Nobody can order", next: "One star needs orders coming in when the call ends." };
  if (stars === 1) return { title: "The disk is still filling up", next: "Two stars need the cause fixed. Something is still writing to the log." };
  if (stars === 2) return { title: "Fixed, but the logs are gone", next: "Three stars need some logs kept, so you can see what happened." };
  return { title: "Fixed for good", next: "The cause is gone and nothing important was lost." };
}

function Row({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="border-t border-white/15 py-3 first:border-0 first:pt-0">
      <dt className="text-[17px] font-medium leading-tight opacity-80">{label}</dt>
      <dd className="text-pretty text-[21px] font-bold leading-snug">{children}</dd>
    </div>
  );
}

function Report({ report }: Pick<CallReview, "report">) {
  const { fixedInMinutes, whatBroke, didWell, missed, nextTime } = report;
  return (
    <section aria-labelledby="report" className="panel">
      <h2 id="report" className="mb-4 text-[29px] font-extrabold leading-none">Morning report</h2>
      <dl>
        <Row label="Fixed in">{fixedInMinutes === null ? "Not fixed" : `${fixedInMinutes} minutes`}</Row>
        <Row label="What broke">{whatBroke}</Row>
        <Row label="What you did well">{didWell}</Row>
        <Row label="What you missed">{missed}</Row>
        <Row label="Next time">{nextTime}</Row>
      </dl>
    </section>
  );
}

function SkillCard({ skills }: Pick<CallReview, "skills">) {
  return (
    <section aria-labelledby="skills" className="panel">
      <h2 id="skills" className="mb-4 text-[29px] font-extrabold leading-none">Skill card</h2>
      <dl>
        {skills.map(({ habit, shown }) => (
          <Row key={habit} label={HABITS[habit]}>
            <span className={SHOWN_COLORS[shown]}>{SHOWN[shown]}</span>
          </Row>
        ))}
      </dl>
    </section>
  );
}

function Timeline({ moments, view, session, startsAt }: Pick<CallReview, "moments"> & EndedProps) {
  return (
    <section aria-labelledby="rewind" className="panel panel-wide">
      <h2 id="rewind" className="text-[29px] font-extrabold leading-none">Rewind</h2>
      <p className="mb-4 mt-1 text-[19px] font-medium opacity-80">Pick a moment. The call goes on live from just before it.</p>
      <ol role="list" aria-labelledby="rewind" className="grid gap-2">
        {moments.map(({ turn, part, elapsedSeconds, said, hurtMost }, index) => (
          <li key={turn}>
            {part === 2 && moments[index - 1]?.part === 1 ? <p className="pb-2 pt-3 text-[17px] font-medium opacity-80">The phone rang again</p> : null}
            <button
              type="button"
              aria-disabled={view.phase === "rewinding"}
              onClick={() => session.rewind(turn)}
              className={`flex w-full flex-wrap items-baseline gap-x-4 rounded-[14px] px-5 pb-2 pt-3 text-left text-[20px] font-semibold leading-snug aria-disabled:opacity-50 ${hurtMost ? "bg-[#7a2218] hover:bg-[#8c291d]" : "bg-white/10 hover:bg-white/20"}`}
            >
              <span className="tabular-nums opacity-80">{clockFrom(startsAt, elapsedSeconds)}</span>{" "}
              <span lang={said === null ? undefined : LANGUAGE_CODES[view.language]} className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                {said ?? "You hung up"}
              </span>{" "}
              {hurtMost ? <strong className="font-extrabold text-[#ffd76a] max-md:basis-full">This hurt most</strong> : null}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Ended({ view, session, startsAt }: EndedProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { ending, review, problem } = view;
  const words = ending ? (storyEnding(view.levelId, ending) ?? describe(ending)) : { title: "Call ended", next: "" };
  useEffect(() => heading.current?.focus(), [words.title]);
  return (
    <main className="ended">
      <div className="verdict">
        <div>
          <h1 key={words.title} ref={heading} tabIndex={-1} className="text-balance text-[clamp(44px,6.4vw,92px)] font-extrabold leading-[.95] outline-none!">
            {words.title}
          </h1>
          <p className="mt-3 max-w-2xl text-pretty text-[24px] font-medium leading-snug">{words.next}</p>
          {review?.rewound ? <p className="mt-1 text-[19px] font-medium opacity-80">You used Rewind, so this score is just for you.</p> : null}
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" onClick={session.playAgain} className="talk h-[62px] rounded-full px-9 pt-1">
              Play again
            </button>
            {ending && view.levelId !== MADE ? <ShareScore language={view.language} ending={ending} /> : null}
          </div>
          <p role="alert" className="mt-3 text-[20px] font-semibold text-[#ffb9a3]">{problem}</p>
          <p role="status" className="text-[20px] font-semibold text-[#ffd76a]">{view.phase === "rewinding" ? "Going back" : ""}</p>
        </div>
        {ending ? (
          <div className="score">
            <p className="text-[clamp(54px,6vw,84px)] leading-none tracking-[.06em] text-[#ffd76a]">
              <span className="sr-only">{ending.stars} of 3 stars</span>
              <span aria-hidden>
                {"★".repeat(ending.stars)}
                <span className="text-white/20">{"★".repeat(3 - ending.stars)}</span>
              </span>
            </p>
            <p className="text-[29px] font-extrabold tabular-nums">{ending.points.toLocaleString("en-IN")} points</p>
          </div>
        ) : null}
      </div>
      {review ? (
        <div className="review">
          <Report report={review.report} />
          <SkillCard skills={review.skills} />
          {view.levelId === MADE ? null : <Board key={review.callId} callId={review.callId} />}
          <Timeline moments={review.moments} view={view} session={session} startsAt={startsAt} />
        </div>
      ) : null}
    </main>
  );
}
