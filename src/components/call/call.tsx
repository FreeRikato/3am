"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Desk } from "./desk";
import { Ended } from "./ended";
import { Asleep, Quiet, Ringing } from "./night";
import { createCallSession, firstView } from "./session";

type CallProps = { readonly startsAt: string; readonly stoppedMinutesBefore: number };

export function Call({ startsAt, stoppedMinutesBefore }: CallProps) {
  const [session] = useState(() => createCallSession(startsAt));
  const view = useSyncExternalStore(session.subscribe, session.getView, firstView);
  useEffect(() => () => session.leave(), [session]);
  switch (view.phase) {
    case "asleep":
    case "waking":
      return <Asleep view={view} session={session} />;
    case "ringing":
    case "connecting":
      return <Ringing view={view} session={session} startsAt={startsAt} />;
    case "call":
      return <Desk view={view} session={session} startsAt={startsAt} stoppedMinutesBefore={stoppedMinutesBefore} />;
    case "quiet":
      return <Quiet />;
    case "ended":
    case "rewinding":
      return <Ended view={view} session={session} startsAt={startsAt} />;
  }
}
