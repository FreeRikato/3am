"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import type { BoardRows, Row, Standing } from "@/game/online/standing";
import { askStanding } from "./board-server";

const nights = (count: number) => `${count} ${count === 1 ? "night" : "nights"}`;

function Place({ row: { place, nickname, points, isYou } }: { readonly row: Row }) {
  return (
    <li aria-current={isYou ? "true" : undefined} className={`flex items-baseline gap-3 rounded-[10px] px-3 pb-1 pt-2 text-[20px] font-semibold leading-snug ${isYou ? "bg-white/15 text-[#ffd76a]" : ""}`}>
      <span className="min-w-7 tabular-nums opacity-80">{place}</span>
      <bdi className="min-w-0 flex-1 [overflow-wrap:anywhere]">{nickname}</bdi>
      {isYou ? <span className="text-[17px] font-medium">You</span> : null}
      <span className="tabular-nums">{points.toLocaleString("en-IN")}</span>
    </li>
  );
}

function Places({ title, rows: { top, you } }: { readonly title: string; readonly rows: BoardRows }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-2 text-[21px] font-bold">{title}</h3>
      {top.length === 0 ? <p className="text-[19px] font-medium opacity-80">Nobody is here yet.</p> : null}
      <ol role="list" aria-label={title}>
        {top.map((row, index) => (
          <Place key={index} row={row} />
        ))}
        {you ? <Place row={you} /> : null}
      </ol>
    </div>
  );
}

function Enter({ callId, onEntered }: { readonly callId: string; readonly onEntered: (standing: Standing) => void }) {
  const [problem, setProblem] = useState("");
  const [isSending, setIsSending] = useState(false);
  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSending) return;
    const nickname = new FormData(event.currentTarget).get("nickname");
    if (typeof nickname !== "string") return;
    setIsSending(true);
    setProblem("");
    const answer = await askStanding({ callId, nickname });
    setIsSending(false);
    if (answer.success) onEntered(answer.data);
    else setProblem(answer.message);
  };
  return (
    <form onSubmit={submit}>
      <label htmlFor="nickname" className="block text-[19px] font-medium">Add your score with a nickname</label>
      <div className="mt-2 flex flex-wrap gap-3">
        <input
          id="nickname"
          name="nickname"
          required
          maxLength={16}
          autoComplete="off"
          aria-describedby="nickname-problem"
          className="h-[54px] min-w-0 flex-1 basis-52 rounded-full bg-white/10 px-6 pt-1 text-[22px] font-semibold"
        />
        <button type="submit" aria-disabled={isSending} className="talk h-[54px] rounded-full px-7 pt-1 text-[22px]! aria-disabled:opacity-60">Add my score</button>
      </div>
      <p id="nickname-problem" role="alert" className="mt-2 text-[19px] font-semibold text-[#ffb9a3]">{problem}</p>
    </form>
  );
}

function ChallengeLink({ beat, isNew }: { readonly beat: string; readonly isNew: boolean }) {
  const button = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  const link = `${location.origin}/?beat=${beat}`;
  useEffect(() => {
    if (isNew) button.current?.focus({ preventScroll: true });
  }, [isNew]);
  const copy = () => navigator.clipboard.writeText(link).then(() => setCopied("yes"), () => setCopied("failed"));
  return (
    <div>
      <p className="text-[19px] font-medium">Your score is on the board.</p>
      <button ref={button} type="button" onClick={() => void copy()} className="talk mt-2 h-[54px] rounded-full px-7 pt-1 text-[22px]!">Copy a challenge link</button>
      <p aria-live="polite" className="mt-2 text-[19px] font-semibold text-[#ffd76a] [overflow-wrap:anywhere]">
        {copied === "yes" ? "Copied. Send it to a friend." : copied === "failed" ? link : ""}
      </p>
    </div>
  );
}

export function Board({ callId }: { readonly callId: string }) {
  const [standing, setStanding] = useState<Standing | null>(null);
  const [problem, setProblem] = useState("");
  const [isNew, setIsNew] = useState(false);
  useEffect(() => {
    const leaving = new AbortController();
    void askStanding({ callId }, leaving.signal).then((answer) => {
      if (leaving.signal.aborted) return;
      if (answer.success) setStanding(answer.data);
      else setProblem(answer.message);
    });
    return () => leaving.abort();
  }, [callId]);
  const entered = (next: Standing) => {
    setIsNew(true);
    setStanding(next);
  };
  return (
    <section aria-labelledby="board" className="panel panel-wide">
      <h2 id="board" className="mb-4 text-[29px] font-extrabold leading-none">Leaderboard</h2>
      {standing ? (
        <div className="grid gap-6">
          {standing.mayEnter ? <Enter callId={callId} onEntered={entered} /> : null}
          {standing.beat ? <ChallengeLink beat={standing.beat} isNew={isNew} /> : null}
          <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
            <Places title="Best ever" rows={standing.level} />
            {standing.tonight ? (
              <Places title="Tonight’s crash" rows={standing.tonight} />
            ) : (
              <form action="/"><button name="tonight" value="1" className="text-[21px] font-bold underline underline-offset-4">Play tonight’s crash</button></form>
            )}
          </div>
          {standing.streak > 0 ? <p className="text-[19px] font-medium opacity-80">Your streak: {nights(standing.streak)}. Each streak forgives one missed night.</p> : null}
        </div>
      ) : (
        <p className="text-[19px] font-medium opacity-80">{problem || "Loading"}</p>
      )}
    </section>
  );
}
