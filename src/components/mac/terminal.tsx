"use client";

import { useEffect, useRef, useState } from "react";
import type { Screen } from "@/components/call/session";

const PROMPT = "selvam@shop-1:~$ ";
const LONGEST_TYPING_MS = 750;
const HOT = /(\b\d{1,3}%|\b\d{2,3}G\b|No space left on device|LOG_LEVEL=\w+|201 created)/;

function Output({ text }: { readonly text: string }) {
  return text.split(HOT).map((part, index) =>
    index % 2 === 1 ? (
      <mark key={index} className="rounded-[3px] bg-[#EFB65F] px-1 font-semibold text-[#111731]">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

function Command({ screen, isNewest }: { readonly screen: Screen; readonly isNewest: boolean }) {
  const { command, output } = screen;
  const [typed, setTyped] = useState(isNewest ? 0 : command.length);
  const isDone = !isNewest || typed >= command.length;
  useEffect(() => {
    if (isDone) return;
    const quick = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pace = quick ? 0 : Math.min(30, LONGEST_TYPING_MS / command.length);
    const step = quick ? command.length : Math.max(1, Math.ceil(16 / pace));
    const timer = setTimeout(() => setTyped((count) => count + step), quick ? 0 : 16);
    return () => clearTimeout(timer);
  }, [typed, isDone, command]);
  return (
    <div>
      <span className="text-[#8fa3e8]">{PROMPT}</span>
      {isDone ? command : command.slice(0, typed)}
      {isDone ? null : <span className="mac-caret" />}
      {isDone && output !== "" ? (
        <div>
          <Output text={output} />
        </div>
      ) : null}
    </div>
  );
}

export function MacTerminal({ screens, size }: { readonly screens: readonly Screen[]; readonly size: number }) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLPreElement>(null);
  useEffect(() => {
    const [outer, inner] = [box.current, content.current];
    if (!outer || !inner) return;
    const observer = new ResizeObserver(() => {
      outer.scrollTop = outer.scrollHeight;
    });
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={box} className="h-full overflow-hidden bg-[#1e1f25] px-4 py-3 text-[#e4e5ea]" style={{ fontSize: size, lineHeight: 1.45 }}>
      <pre ref={content} className="whitespace-pre-wrap [overflow-wrap:anywhere]">
        {screens.map((screen, index) => (
          <Command key={index} screen={screen} isNewest={index === screens.length - 1} />
        ))}
        <div>
          <span className="text-[#8fa3e8]">{PROMPT}</span>
          <span className="mac-caret" />
        </div>
      </pre>
    </div>
  );
}
