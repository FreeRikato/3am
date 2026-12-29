import { useLayoutEffect, type RefObject } from "react";

const PUSH_MS = 850;
const FADE_MS = 110;
const EASE = "cubic-bezier(.65, 0, .2, 1)";
const FILM = { width: 1280, height: 800 } as const;
const PAINTED_SCREEN = { x: 297, y: 138, width: 648, height: 405 } as const;

type Landing = {
  readonly night: RefObject<HTMLElement | null>;
  readonly call: RefObject<HTMLElement | null>;
  readonly isLanding: boolean;
  readonly onLanded: () => void;
};

function openFilm(night: HTMLElement | null): HTMLVideoElement | null {
  const film = night?.querySelector<HTMLVideoElement>('video[data-clip="open"]');
  return film && !film.hidden && film.ended ? film : null;
}

function pushInto(film: HTMLVideoElement) {
  const { clientWidth: width, clientHeight: height } = film;
  const cover = Math.max(width / FILM.width, height / FILM.height);
  const [across = 50, down = 50] = getComputedStyle(film).objectPosition.split(" ").map((part) => Number.parseFloat(part));
  const scale = Math.min((PAINTED_SCREEN.width * cover) / width, (PAINTED_SCREEN.height * cover) / height);
  const middleX = (width - FILM.width * cover) * (across / 100) + (PAINTED_SCREEN.x + PAINTED_SCREEN.width / 2) * cover;
  const middleY = (height - FILM.height * cover) * (down / 100) + (PAINTED_SCREEN.y + PAINTED_SCREEN.height / 2) * cover;
  const x = middleX - (width * scale) / 2;
  const y = middleY - (height * scale) / 2;
  return {
    call: [`translate(${x}px, ${y}px) scale(${scale})`, "translate(0px, 0px) scale(1)"],
    film: ["translate(0px, 0px) scale(1)", `translate(${-x / scale}px, ${-y / scale}px) scale(${1 / scale})`],
  };
}

export function useLanding({ night, call, isLanding, onLanded }: Landing) {
  useLayoutEffect(() => {
    if (!isLanding) return;
    const film = openFilm(night.current);
    const desk = call.current;
    if (!film || !desk || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return onLanded();
    const push = pushInto(film);
    const moves = [
      desk.animate({ transform: push.call }, { duration: PUSH_MS, easing: EASE, fill: "backwards" }),
      film.animate({ transform: push.film }, { duration: PUSH_MS, easing: EASE, fill: "both" }),
      desk.animate({ opacity: [0, 1] }, { duration: FADE_MS, fill: "backwards" }),
    ];
    for (const move of moves) move.pause();
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        for (const move of moves) move.play();
      });
    });
    void Promise.all(moves.map((move) => move.finished)).then(onLanded, () => undefined);
    return () => {
      cancelAnimationFrame(frame);
      for (const move of moves) move.cancel();
    };
  }, [night, call, isLanding, onLanded]);
}
