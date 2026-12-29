import type { Language } from "@/game/shapes";
import type { Ending } from "./session";

type Shared = { readonly language: Language; readonly stars: number; readonly origin: string };

export function postFor({ language, stars, origin }: Shared): string {
  const spoken = `${language[0]?.toUpperCase()}${language.slice(1)}`;
  const text = `I fixed a 2:47 AM outage in ${spoken}, ${stars} ${stars === 1 ? "star" : "stars"} out of 3. Can you beat me?`;
  return `https://x.com/intent/post?${new URLSearchParams({ text, url: origin })}`;
}

export function ShareScore({ language, ending }: { readonly language: Language; readonly ending: Ending }) {
  if (ending.stars === 0) return null;
  return (
    <a href={postFor({ language, stars: ending.stars, origin: location.origin })} target="_blank" rel="noreferrer" className="flex h-[62px] items-center rounded-full bg-white/15 px-8 pt-1 text-[22px] font-bold hover:bg-white/25">
      Share my score
    </a>
  );
}
