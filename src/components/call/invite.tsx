"use client";

import { useEffect, useState } from "react";
import type { Challenge, Tonight } from "@/game/online/standing";
import { askChallenge, askTonight } from "./board-server";
import type { CallSession } from "./session";

type Invited = ({ readonly kind: "challenge" } & Challenge) | ({ readonly kind: "tonight" } & Tonight);

async function readInvite(search: string, signal: AbortSignal): Promise<Invited | null> {
  const asked = new URLSearchParams(search);
  const beat = asked.get("beat");
  if (beat) {
    const challenge = await askChallenge(beat, signal);
    return challenge && { kind: "challenge", ...challenge };
  }
  if (!asked.has("tonight")) return null;
  const tonight = await askTonight(signal);
  return tonight && { kind: "tonight", ...tonight };
}

export function Invite({ session }: { readonly session: CallSession }) {
  const [invited, setInvited] = useState<Invited | null>(null);
  useEffect(() => {
    const leaving = new AbortController();
    readInvite(location.search, leaving.signal).then(
      (found) => {
        if (!found || leaving.signal.aborted) return;
        session.choose({ levelId: found.levelId });
        setInvited(found);
      },
      () => undefined,
    );
    return () => leaving.abort();
  }, [session]);
  if (!invited) return null;
  return (
    <p className="invite">
      {invited.kind === "challenge" ? (
        <><bdi>{invited.nickname}</bdi> scored {invited.points.toLocaleString("en-IN")}. Your phone is ringing.</>
      ) : (
        <>Tonight’s crash. {invited.streak > 0 ? `Your streak: ${invited.streak}.` : "Everyone gets the same one."}</>
      )}
    </p>
  );
}
