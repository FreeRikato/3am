"use client";

import { useEffect, useRef, type RefObject } from "react";

type RoomProps = { readonly light: RefObject<HTMLElement | null>; readonly withSelvam?: boolean };
type Point = readonly [number, number];

const CELL = 8;
const LONGEST_STROKE = 22;
const NEEDS_LEFT = 130;

const BODY =
  "M.37 .7C.36 .66 .35 .63 .33 .59C.25 .52 .21 .42 .22 .3C.24 .16 .36 .07 .5 .08C.61 .09 .68 .15 .695 .235C.7 .27 .705 .29 .7 .315C.715 .35 .745 .385 .765 .41C.77 .43 .745 .435 .725 .437C.728 .452 .738 .462 .74 .474C.738 .485 .728 .49 .72 .492C.732 .5 .735 .512 .726 .524C.728 .56 .72 .595 .68 .605C.64 .612 .6 .61 .575 .615C.57 .65 .572 .68 .58 .705C.66 .74 .75 .77 .79 .84C.84 .94 .9 1.03 1.04 1.09L1.04 3L-.4 3C-.4 1.2 -.2 .92 .03 .84C.13 .78 .28 .77 .37 .7Z";
const HAIR = "M.345 .56C.25 .5 .205 .41 .215 .29C.235 .14 .36 .06 .5 .07C.62 .08 .69 .14 .7 .215C.62 .2 .56 .215 .53 .25C.52 .31 .51 .34 .49 .36C.47 .42 .44 .47 .4 .5C.39 .53 .37 .55 .345 .56Z";
const FACE = "M.625 .268C.645 .255 .668 .255 .688 .262M.64 .318C.655 .308 .67 .308 .682 .316M.69 .49L.724 .491M.71 .432C.7 .425 .7 .415 .706 .408";
const HEADSET = "M.455 .36C.43 .22 .44 .13 .49 .055";

function randomFrom(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 16_807) % 2_147_483_647;
    return value / 2_147_483_647;
  };
}

function shape(path: string, [left, top]: Point, size: number): Path2D {
  const placed = new Path2D();
  placed.addPath(new Path2D(path), new DOMMatrix().translate(left, top).scale(size));
  return placed;
}

function draw(canvas: HTMLCanvasElement, light: DOMRect, withSelvam: boolean) {
  const pen = canvas.getContext("2d");
  if (!pen) return;
  const { clientWidth: width, clientHeight: height } = canvas;
  const sharpness = Math.min(2, window.devicePixelRatio);
  canvas.width = width * sharpness;
  canvas.height = height * sharpness;
  pen.scale(sharpness, sharpness);
  pen.fillStyle = "#0b0f26";
  pen.fillRect(0, 0, width, height);

  const random = randomFrom(47);
  const centre: Point = [light.x + light.width / 2, light.y + light.height / 2];
  const reach = Math.max(light.width, light.height) * 0.75;
  const awayFrom = (x: number, y: number) =>
    Math.hypot(Math.max(light.left - x, 0, x - light.right), Math.max(light.top - y, 0, y - light.bottom));

  const shows = withSelvam && light.left > NEEDS_LEFT;
  const size = Math.min(light.height * 0.98, light.left * 1.12);
  const seat: Point = [light.left - size * 0.98, light.bottom - size * 1.02];
  const [body, hair] = [shape(BODY, seat, size), shape(HAIR, seat, size)];

  if (shows) {
    pen.fillStyle = "#090c20";
    pen.fill(body);
    pen.fillStyle = "#04060f";
    pen.fill(hair);
  }
  pen.lineCap = "round";
  for (let gridY = 0; gridY < height + CELL; gridY += CELL) {
    for (let gridX = 0; gridX < width + CELL; gridX += CELL) {
      const [x, y] = [gridX + (random() - 0.5) * CELL * 2, gridY + (random() - 0.5) * CELL * 2];
      const away = awayFrom(x, y);
      const glow = Math.exp(-away / reach);
      const inBody = shows && pen.isPointInPath(body, x * sharpness, y * sharpness);
      const inHair = inBody && pen.isPointInPath(hair, x * sharpness, y * sharpness);
      const across = (x - seat[0]) / size;
      const isUnderCaptions = withSelvam && y > light.bottom + 8;
      const band = Math.sin(away / 34 + Math.sin(x / 210) * 1.4 + Math.sin(y / 160)) > 0.45;
      const angle = Math.atan2(y - centre[1], x - centre[0]) + Math.PI / 2 + (random() - 0.5) * 0.5;
      const bend = inBody ? 1.15 + (random() - 0.5) * 0.35 : angle;
      const isLit = inBody ? across > (inHair ? 0.62 : 0.44) + random() * 0.22 : band && random() < glow * 1.25;
      const strength = inBody ? (isLit ? 0.55 + across * 0.4 : inHair ? 0.05 : 0.2) : isLit ? 0.16 + glow * 0.5 : 0.05 + glow * 0.24;
      const length = (inBody ? 0.45 : 1) * LONGEST_STROKE * (0.45 + random() * 0.55);
      const ink = strength * (isUnderCaptions ? 0.4 : 1);
      pen.strokeStyle = isLit ? `rgb(239 182 95 / ${ink})` : `rgb(150 160 224 / ${ink})`;
      pen.lineWidth = 0.7 + random() * 0.6;
      pen.beginPath();
      pen.moveTo(x - (Math.cos(bend) * length) / 2, y - (Math.sin(bend) * length) / 2);
      pen.lineTo(x + (Math.cos(bend) * length) / 2, y + (Math.sin(bend) * length) / 2);
      pen.stroke();
    }
  }
  if (!shows) return;
  pen.strokeStyle = "rgb(246 238 214 / .55)";
  pen.lineWidth = 1.4;
  pen.save();
  pen.beginPath();
  pen.rect(0, 0, width, light.bottom + 4);
  pen.clip();
  pen.stroke(body);
  pen.restore();
  pen.stroke(shape(FACE, seat, size));
  pen.strokeStyle = "#c9c6da";
  pen.lineWidth = size * 0.028;
  pen.stroke(shape(HEADSET, seat, size));
  pen.fillStyle = "#1b2347";
  pen.beginPath();
  pen.ellipse(seat[0] + size * 0.46, seat[1] + size * 0.395, size * 0.05, size * 0.072, 0.1, 0, Math.PI * 2);
  pen.fill();
  pen.lineWidth = 1.6;
  pen.stroke();
}

export function Room({ light, withSelvam = false }: RoomProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const [room, source] = [canvas.current, light.current];
    if (!room || !source) return;
    const redraw = () => draw(room, source.getBoundingClientRect(), withSelvam);
    const observer = new ResizeObserver(redraw);
    observer.observe(room);
    observer.observe(source);
    return () => observer.disconnect();
  }, [light, withSelvam]);
  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 -z-10 size-full" />;
}
