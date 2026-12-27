import type { ReactNode } from "react";

type WindowProps = {
  readonly title: string;
  readonly isFront: boolean;
  readonly isDark?: boolean;
  readonly toolbar?: ReactNode;
  readonly place: { readonly left: number; readonly top: number; readonly width: number; readonly height: number };
  readonly children: ReactNode;
};

const LIGHTS = ["#ff5f57", "#febc2e", "#28c840"] as const;

export function MacWindow({ title, isFront, isDark = false, toolbar, place, children }: WindowProps) {
  const bar = isDark ? (isFront ? "#34353c" : "#2b2c32") : isFront ? "#f6f6f6" : "#ededed";
  const off = isDark ? "#55565e" : "#d0d0d2";
  return (
    <div
      data-window={title}
      className={`mac-window absolute flex flex-col overflow-hidden rounded-[14px] ${isFront ? "mac-window-front" : "mac-window-back"}`}
      style={{ ...place, background: bar, zIndex: isFront ? 20 : 10 }}
    >
      <div className={`relative flex shrink-0 items-center px-3.5 ${toolbar ? "h-[52px]" : "h-[38px]"}`} style={{ color: isDark ? "#e6e6ea" : "#3a3a3c" }}>
        <div className="flex gap-2">
          {LIGHTS.map((color) => (
            <span key={color} className="size-3 rounded-full" style={{ background: isFront ? color : off }} />
          ))}
        </div>
        {toolbar ? (
          <div className="ml-5 min-w-0 flex-1">{toolbar}</div>
        ) : (
          <div className="absolute inset-0 grid place-items-center text-[13px] font-semibold opacity-85">{title}</div>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
    </div>
  );
}
