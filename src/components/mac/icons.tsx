import type { ReactNode } from "react"

type IconProps = { readonly size?: number }

const TILE = "M50 4c33 0 46 13 46 46S83 96 50 96 4 83 4 50 17 4 50 4Z"

function tile({ id, from, to, art }: { id: string; from: string; to: string; art: ReactNode }) {
  return function TileIcon({ size = 48 }: IconProps) {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,.28))" }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor={from} />
            <stop offset="1" stopColor={to} />
          </linearGradient>
        </defs>
        <path d={TILE} fill={`url(#${id})`} />
        {art}
        <path d={TILE} fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.5" />
      </svg>
    )
  }
}

export const FilesIcon = tile({ id: "i-files", from: "#7cc4ff", to: "#2f7fe6", art: (
  <><path d="M22 36c0-4 2-6 6-6h13l6 7h25c4 0 6 2 6 6v24c0 4-2 6-6 6H28c-4 0-6-2-6-6Z" fill="#fff" fillOpacity=".95" /><path d="M22 46h56" stroke="#2f7fe6" strokeOpacity=".35" strokeWidth="2.5" /></>
) })

export const BrowserIcon = tile({ id: "i-browser", from: "#fbfcff", to: "#dbe5f3", art: (
  <><circle cx="50" cy="50" r="32" fill="#1f7ae0" /><path d="M18 50h64M50 18c-22 20-22 44 0 64M50 18c22 20 22 44 0 64M23 34h54M23 66h54" fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="3" /></>
) })

export const NotesIcon = tile({ id: "i-notes", from: "#ffffff", to: "#f3f1ea", art: (
  <><path d="M4 34C6 11 20 4 50 4s44 7 46 30Z" fill="#f7c948" /><path d="M22 50h56M22 63h56M22 76h34" stroke="#b9b6ac" strokeWidth="3.5" strokeLinecap="round" /></>
) })

export const ChatIcon = tile({ id: "i-chat", from: "#7a6cf0", to: "#4a37c4", art: (
  <><path d="M24 30h52c3 0 5 2 5 5v26c0 3-2 5-5 5H48L34 78V66H24c-3 0-5-2-5-5V35c0-3 2-5 5-5Z" fill="#fff" /><path d="M31 43h38M31 53h24" stroke="#5a49d2" strokeWidth="4" strokeLinecap="round" /></>
) })

export const EditorIcon = tile({ id: "i-editor", from: "#2c3b57", to: "#141c2f", art: (
  <path d="M38 33 21 50l17 17M62 33l17 17-17 17M55 27 45 73" fill="none" stroke="#6fd3c1" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
) })

export const TerminalIcon = tile({ id: "i-term", from: "#4a4d57", to: "#16171c", art: (
  <path d="m24 32 16 14-16 14M47 63h22" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
) })

export const SettingsIcon = tile({ id: "i-settings", from: "#b4bac4", to: "#717987", art: (
  <><path d="M24 36h52M24 50h52M24 64h52" stroke="#fff" strokeWidth="4" strokeLinecap="round" /><circle cx="62" cy="36" r="7" fill="#fff" /><circle cx="37" cy="50" r="7" fill="#fff" /><circle cx="56" cy="64" r="7" fill="#fff" /></>
) })

export function BinIcon({ size = 48 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <path d="M22 24h56l-7 62c-.6 5-4 7-9 7H38c-5 0-8.400-2-9-7Z" fill="#fff" fillOpacity=".55" />
      <path d="M36 34l4 50M50 34v50M64 34l-4 50" stroke="#fff" strokeOpacity=".7" strokeWidth="3" />
      <ellipse cx="50" cy="23" rx="30" ry="7" fill="#e9edf4" fillOpacity=".95" />
      <ellipse cx="50" cy="24" rx="24" ry="4" fill="#69748a" fillOpacity=".55" />
    </svg>
  )
}
