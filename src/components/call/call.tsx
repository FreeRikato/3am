"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Desk } from "./desk";
import { LastFrame } from "./desk-film";
import { Ended } from "./ended";
import { Night, Quiet } from "./night";
import { createCallSession, firstView } from "./session";

type CallProps = { readonly startsAt: string; readonly stoppedMinutesBefore: number };

export function Call({ startsAt, stoppedMinutesBefore }: CallProps) {
  const [session] = useState(() => createCallSession(startsAt));
  const view = useSyncExternalStore(session.subscribe, session.getView, firstView);
  const [phases, setPhases] = useState({ now: view.phase, before: view.phase });
  if (view.phase !== phases.now) setPhases({ now: view.phase, before: phases.now });
  useEffect(() => () => session.leave(), [session]);
  switch (view.phase) {
    case "asleep":
    case "waking":
    case "ringing":
    case "connecting":
      return <Night view={view} session={session} startsAt={startsAt} />;
    case "call":
      return (
        <>
          <Desk view={view} session={session} startsAt={startsAt} stoppedMinutesBefore={stoppedMinutesBefore} />
          {phases.before === "connecting" ? <LastFrame /> : null}
        </>
      );
    case "quiet":
      return <Quiet />;
    case "ended":
    case "rewinding":
      return <Ended view={view} session={session} startsAt={startsAt} />;
  }
}
