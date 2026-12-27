import type { Hands, Spot } from "@/components/call/hands";

type Point = readonly [x: number, y: number];

export function Pointer({ pointer, places }: { readonly pointer: Hands["pointer"]; readonly places: Record<Spot, Point> }) {
  const { spot, drift, travelMs } = pointer;
  const [x, y] = places[spot];
  const transitionDuration = `${Math.round(travelMs)}ms`;
  return (
    <div className="mac-pointer-x pointer-events-none absolute left-0 top-0 z-40" style={{ transform: `translateX(${x + drift[0]}px)`, transitionDuration }}>
      <div className="mac-pointer-y" style={{ transform: `translateY(${y + drift[1]}px)`, transitionDuration }}>
        <svg width="19" height="28" viewBox="0 0 19 28">
          <path d="M1.5 1.5v20.3l4.9-4.700 3.2 7.6 3.7-1.6-3.2-7.4h6.6Z" fill="#0b0c10" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}
