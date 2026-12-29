import { gameEventSchema, type GameEvent, type Language, type TeamNames } from "@/game/shapes";

type InCall = { readonly callId: string; readonly free: boolean };
export type Ask =
  | { readonly do: "start"; readonly language: Language; readonly hints: boolean; readonly names?: TeamNames; readonly levelId?: string; readonly madeId?: string }
  | ({ readonly do: "say"; readonly turn: number; readonly text: string } & InCall)
  | ({ readonly do: "hint" | "nudge"; readonly turn: number } & InCall)
  | ({ readonly do: "pick_up_again" } & InCall)
  | { readonly do: "rewind"; readonly from: { readonly callId: string; readonly turn: number }; readonly free: boolean }
  | { readonly do: "hang_up"; readonly callId: string; readonly turn: number }
  | { readonly do: "speak"; readonly callId: string; readonly turn: number; readonly wav: Uint8Array<ArrayBuffer> };

function send(ask: Ask, signal: AbortSignal): Promise<Response> {
  if (ask.do === "speak") {
    const where = new URLSearchParams({ callId: ask.callId, turn: String(ask.turn) });
    return fetch(`/api/turn?${where}`, { method: "POST", headers: { "content-type": "audio/wav" }, body: ask.wav, signal });
  }
  return fetch("/api/turn", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ask), signal });
}

export async function* askServer(ask: Ask, signal: AbortSignal): AsyncGenerator<GameEvent> {
  const response = await send(ask, signal);
  if (!response.ok || !response.body) throw new Error("The server refused the turn");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    const lines = (rest + value).split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) yield gameEventSchema.parse(JSON.parse(line));
  }
}
