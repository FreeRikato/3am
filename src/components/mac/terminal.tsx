"use client";

import { useEffect, useRef } from "react";
import type { Hands, Screen } from "@/components/call/hands";

const PROMPT = "selvam@shop-1:~$ ";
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

const prompt = <span className="text-[#8fa3e8]">{PROMPT}</span>;

function Command({ screen: { command, output, isRunning } }: { readonly screen: Screen }) {
  return (
    <div>
      {prompt}
      {command}
      {output !== "" ? (
        <div>
          <Output text={output} />
        </div>
      ) : null}
      {isRunning ? <div><span className="mac-caret mac-caret-blinks" /></div> : null}
    </div>
  );
}

export function MacTerminal({ screens, typing, size }: { readonly screens: readonly Screen[]; readonly typing: Hands["typing"]; readonly size: number }) {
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
  const typed = typing?.into === "terminal" ? typing.text : "";
  return (
    <div ref={box} className="h-full overflow-hidden bg-[#1e1f25] px-4 py-3 text-[#e4e5ea]" style={{ fontSize: size, lineHeight: 1.45 }}>
      <pre ref={content} className="whitespace-pre-wrap [overflow-wrap:anywhere]">
        {screens.map((screen, index) => (
          <Command key={index} screen={screen} />
        ))}
        {screens.at(-1)?.isRunning ? null : (
          <div>
            {prompt}
            {typed}
            <span className={typed === "" ? "mac-caret mac-caret-blinks" : "mac-caret"} />
          </div>
        )}
      </pre>
    </div>
  );
}
