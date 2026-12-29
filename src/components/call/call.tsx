"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Desk } from "./desk";
import { Ended } from "./ended";
import { useLanding } from "./landing";
import { Night, Quiet } from "./night";
import { createCallSession, firstView } from "./session";

type CallProps = { readonly startsAt: string; readonly stoppedMinutesBefore: number };

export function Call({ startsAt, stoppedMinutesBefore }: CallProps) {
  const [session] = useState(() => createCallSession(startsAt));
  const view = useSyncExternalStore(session.subscribe, session.getView, firstView);
  const [last, setLast] = useState({ phase: view.phase, isLanding: false });
  const isLanding = view.phase === last.phase ? last.isLanding : last.phase === "connecting" && view.phase === "call";
  if (view.phase !== last.phase) setLast({ phase: view.phase, isLanding });
  const night = useRef<HTMLElement>(null);
  const call = useRef<HTMLDivElement>(null);
  const onLanded = useCallback(() => {
    setLast((now) => ({ ...now, isLanding: false }));
    session.deskHasLanded();
  }, [session]);
  useLanding({ night, call, isLanding, onLanded });
  useEffect(() => () => session.leave(), [session]);
  switch (view.phase) {
    case "asleep":
    case "waking":
    case "ringing":
    case "connecting":
    case "call":
      return (
        <>
          {view.phase !== "call" || isLanding ? <Night ref={night} view={view} session={session} startsAt={startsAt} /> : null}
          {view.phase === "call" ? (
            <div ref={call} data-slot="desk" className="origin-top-left">
              <Desk view={view} session={session} startsAt={startsAt} stoppedMinutesBefore={stoppedMinutesBefore} />
            </div>
          ) : null}
        </>
      );
    case "quiet":
      return <Quiet />;
    case "ended":
    case "rewinding":
      return <Ended view={view} session={session} startsAt={startsAt} />;
  }
}
