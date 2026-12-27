"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Spot } from "@/components/call/hands";
import type { CallView } from "@/components/call/session";
import { BinIcon, BrowserIcon, ChatIcon, EditorIcon, FilesIcon, NotesIcon, SettingsIcon, TerminalIcon } from "./icons";
import { BrowserContent, BrowserToolbar, ChatContent } from "./pages";
import { Pointer } from "./pointer";
import { MacTerminal } from "./terminal";
import { MacWindow } from "./window";

type MacProps = Pick<CallView, "screens" | "page" | "messages" | "front" | "hands"> & { readonly time: string };

const PHONE_SCREEN = "(width < 48rem)";
const SMALL_FRAME_WIDTH = 760;

const APPS = [
  { id: "files", icon: FilesIcon },
  { id: "browser", icon: BrowserIcon },
  { id: "chat", icon: ChatIcon },
  { id: "notes", icon: NotesIcon },
  { id: "editor", icon: EditorIcon },
  { id: "terminal", icon: TerminalIcon },
  { id: "settings", icon: SettingsIcon },
] as const;

const MENUS = {
  desktop: ["Files", "File", "Edit", "View", "Go", "Window", "Help"],
  browser: ["Browser", "File", "Edit", "View", "History", "Window", "Help"],
  terminal: ["Terminal", "Shell", "Edit", "View", "Window", "Help"],
  chat: ["Chat", "File", "Edit", "View", "Window", "Help"],
} as const;

const wallpaper = (
  <svg className="absolute inset-0 size-full" viewBox="0 0 1200 750" preserveAspectRatio="none">
    <defs>
      <linearGradient id="w-sky" x1="0" y1="0" x2=".5" y2="1"><stop stopColor="#141a4a" /><stop offset=".5" stopColor="#4b3f95" /><stop offset="1" stopColor="#d9798a" /></linearGradient>
      <linearGradient id="w-1" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7a5fc4" /><stop offset="1" stopColor="#ef9a86" /></linearGradient>
      <linearGradient id="w-2" x1="0" y1="0" x2="1" y2=".7"><stop stopColor="#3a3f9f" /><stop offset=".6" stopColor="#a2579f" /><stop offset="1" stopColor="#f0a07c" /></linearGradient>
      <linearGradient id="w-3" x1="0" y1="0" x2="1" y2=".5"><stop stopColor="#1c2468" /><stop offset=".65" stopColor="#5a3b8e" /><stop offset="1" stopColor="#b5588c" /></linearGradient>
      <linearGradient id="w-4" x1="0" y1="0" x2="1" y2=".3"><stop stopColor="#0d1238" /><stop offset="1" stopColor="#3b2a6e" /></linearGradient>
    </defs>
    <rect width="1200" height="750" fill="url(#w-sky)" />
    <path d="M0 395C190 250 370 260 560 350S940 400 1200 170v580H0Z" fill="url(#w-1)" opacity=".75" />
    <path d="M0 470C230 520 350 330 590 400s370 190 610-20v370H0Z" fill="url(#w-2)" />
    <path d="M0 520c210-60 330 90 560 80s400-150 640-60v210H0Z" fill="url(#w-3)" />
    <path d="M0 660c260-90 420 40 690 10s350-70 510-20v100H0Z" fill="url(#w-4)" />
  </svg>
);

const wholeScreen = { left: 8, top: 40, width: 464, height: 352 } as const;
const layouts = {
  large: {
    width: 1200,
    height: 750,
    letters: 18,
    browser: { left: 70, top: 58, width: 820, height: 520 },
    terminal: { left: 300, top: 122, width: 850, height: 500 },
    chat: { left: 610, top: 170, width: 480, height: 400 },
  },
  small: {
    width: 880,
    height: 550,
    letters: 17,
    browser: { left: 30, top: 46, width: 700, height: 400 },
    terminal: { left: 90, top: 78, width: 760, height: 380 },
    chat: { left: 420, top: 90, width: 420, height: 350 },
  },
  phone: { width: 480, height: 400, letters: 14, browser: wholeScreen, terminal: wholeScreen, chat: wholeScreen },
} as const;
type LayoutName = keyof typeof layouts;

const ICON = 48;
const DOCK_STEP = ICON + 12;
const DOCK_WIDTH = 509;
const DOCK_FROM_BOTTOM = 40;

function placesIn({ width, height, browser }: (typeof layouts)[LayoutName], isPhone: boolean): Record<Spot, readonly [number, number]> {
  const iconOf = (app: (typeof APPS)[number]["id"]) => {
    const index = APPS.findIndex(({ id }) => id === app);
    const x = isPhone ? width / 2 : (width - DOCK_WIDTH) / 2 + 12 + ICON / 2 + index * DOCK_STEP;
    return [x, height - (isPhone ? 24 : DOCK_FROM_BOTTOM)] as const;
  };
  return {
    rest: [width * 0.68, height * 0.6],
    dock: [width * 0.52, height * 0.84],
    address: [browser.left + browser.width * 0.52, browser.top + 28],
    terminal: iconOf("terminal"),
    browser: iconOf("browser"),
    chat: iconOf("chat"),
  };
}

function pickLayout(frameWidth: number): LayoutName {
  if (window.matchMedia(PHONE_SCREEN).matches) return "phone";
  return frameWidth < SMALL_FRAME_WIDTH ? "small" : "large";
}

export function Mac({ screens, page, messages, front, hands, time }: MacProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [{ frameWidth, name }, setFrame] = useState<{ frameWidth: number; name: LayoutName }>({ frameWidth: layouts.large.width, name: "large" });
  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return;
    const measure = () => setFrame({ frameWidth: element.clientWidth, name: pickLayout(element.clientWidth) });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const isPhone = name === "phone";
  const place = layouts[name];
  const { width, height } = place;
  const places = placesIn(place, isPhone);
  const open = new Set<string>([
    "files",
    ...(screens.length > 0 ? ["terminal"] : []),
    ...(page ? ["browser"] : []),
    ...(messages.length > 0 ? ["chat"] : []),
    front,
  ]);
  const isShown = (app: "terminal" | "browser" | "chat") => open.has(app) && (!isPhone || front === app);
  return (
    <div ref={frame} aria-hidden inert className="relative w-full overflow-hidden" style={{ aspectRatio: `${width} / ${height}` }}>
      <div className="mac absolute left-0 top-0 origin-top-left overflow-hidden" style={{ width, height, transform: `scale(${frameWidth / width})` }}>
        {wallpaper}
        <div className="mac-menubar absolute inset-x-0 top-0 z-30 flex h-[32px] items-center justify-between px-4 text-[13.5px] font-medium text-white">
          <div className="flex gap-5">
            {MENUS[front].slice(0, isPhone ? 1 : undefined).map((menu, index) => (
              <span key={menu} className={index === 0 ? "font-bold" : ""}>{menu}</span>
            ))}
          </div>
          <span className="tabular-nums">{time}</span>
        </div>
        {page?.page !== "chat" && isShown("browser") ? (
          <MacWindow title="Browser" isFront={front === "browser"} place={place.browser} toolbar={<BrowserToolbar page={page?.page} typing={hands.typing} />}>
            {page ? <BrowserContent page={page} /> : <div className="h-full bg-white" />}
          </MacWindow>
        ) : null}
        {isShown("terminal") ? (
          <MacWindow title="selvam: shop-1" isFront={front === "terminal"} isDark place={place.terminal}>
            <MacTerminal screens={screens} typing={hands.typing} size={place.letters} />
          </MacWindow>
        ) : null}
        {isShown("chat") ? (
          <MacWindow title="Team chat" isFront={front === "chat"} place={place.chat}>
            <ChatContent messages={messages} typing={hands.typing} />
          </MacWindow>
        ) : null}
        {isPhone ? null : (
          <div className="absolute inset-x-0 bottom-[10px] z-30 flex justify-center">
            <div className="mac-glass flex items-end gap-3 rounded-[20px] px-3 pb-2.5 pt-2">
              {APPS.map(({ id, icon: Icon }) => (
                <div key={id} className="relative">
                  <Icon />
                  {open.has(id) ? <span className="absolute -bottom-[6px] left-1/2 size-1 -translate-x-1/2 rounded-full bg-white/85" /> : null}
                </div>
              ))}
              <span className="mx-0.5 h-11 w-px self-center bg-white/30" />
              <BinIcon />
            </div>
          </div>
        )}
        <Pointer pointer={hands.pointer} places={places} />
      </div>
    </div>
  );
}
