import { addressOf, type Hands } from "@/components/call/hands";
import type { Page } from "@/game/shapes";

type BrowserPage = Exclude<Page, { page: "chat" }>;
const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

type Typing = { readonly typing: Hands["typing"] };

export function BrowserToolbar({ page, typing }: Typing & { readonly page: BrowserPage | null }) {
  const typed = typing?.into === "browser" ? typing.text : null;
  return (
    <div className="flex items-center gap-4 text-[#5b5b60]">
      <svg width="34" height="14" viewBox="0 0 34 14" {...line}>
        <path d="M7 1 1 7l6 6" />
        <path d="m27 1 6 6-6 6" opacity=".35" />
      </svg>
      <div className="mx-auto flex h-[30px] w-[340px] min-w-0 items-center justify-center rounded-full bg-white text-[13px] text-[#2b2b2e] shadow-[inset_0_0_0_.5px_rgba(0,0,0,.14)]">
        {typed ?? (page ? addressOf(page) : "")}
        {typed === null ? null : <span className="ml-px h-[15px] w-px bg-[#2b2b2e]" />}
      </div>
      <svg width="15" height="15" viewBox="0 0 15 15" {...line}>
        <path d="M7.5 1v13M1 7.5h13" />
      </svg>
    </div>
  );
}

function ShopPage({ page }: { readonly page: Extract<Page, { page: "shop" }> }) {
  const placed = page.ordersWorking;
  return (
    <div className="h-full bg-white text-[#1d1d1f]">
      <div className="flex h-[50px] items-center justify-between border-b border-[#ececec] px-7">
        <span className="text-[19px] font-bold text-[#1d5b48]">Kadai</span>
        <span className="text-[13px] text-[#6a6a70]">Deliver to Adyar, Chennai</span>
      </div>
      <div className="flex flex-wrap gap-8 px-7 pt-7">
        <div className="min-w-[230px] flex-1">
          <div className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full text-[19px] font-bold text-white" style={{ background: placed ? "#25805d" : "#c23b2e" }}>
              {placed ? "✓" : "!"}
            </span>
            <p className="text-[26px] font-semibold leading-tight">{page.message}</p>
          </div>
          <p className="mt-2.5 text-[15.5px] leading-relaxed text-[#55555a]">
            {placed ? "We are packing it now." : "Your order was not placed. Please try again."}
          </p>
          {placed ? null : (
            <div className="mt-5 grid h-[42px] w-[150px] place-items-center rounded-lg bg-[#1d5b48] text-[15.5px] font-semibold text-white">Pay ₹600</div>
          )}
        </div>
        <div className="h-fit w-[230px] rounded-xl bg-[#f4f5f4] px-4 py-3 text-[14px]">
          <div className="flex justify-between py-1.5"><span>Filter coffee, 500 g</span><span>₹340</span></div>
          <div className="flex justify-between py-1.5"><span>Steel tumblers, 2</span><span>₹260</span></div>
          <div className="mt-1.5 flex justify-between border-t border-[#dcdedc] pt-2.5 font-semibold"><span>Total</span><span>₹600</span></div>
        </div>
      </div>
    </div>
  );
}

const CHART = { width: 700, height: 250, left: 44, bottom: 26 } as const;

type Chart = { readonly title: string; readonly unit: string; readonly most: number; readonly points: readonly { readonly time: string; readonly value: number }[] };

function ChartPage({ title, unit, most, points }: Chart) {
  const { width, height, left, bottom } = CHART;
  const latest = points.at(-1)?.value ?? 0;
  const x = (index: number) => left + (index / Math.max(1, points.length - 1)) * (width - left - 16);
  const y = (value: number) => 10 + (1 - value / most) * (height - bottom - 10);
  const path = points.map((point, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)} ${y(point.value).toFixed(1)}`).join("");
  const labels = [0, Math.floor((points.length - 1) / 2), points.length - 1].filter((index, at, all) => all.indexOf(index) === at);
  const color = latest >= most * 0.9 ? "#c23b2e" : "#1f6fd0";
  return (
    <div className="flex h-full flex-col bg-[#fbfbfa] px-7 py-5 text-[#1d1d1f]">
      <div className="flex items-baseline justify-between">
        <p className="text-[19px] font-semibold">{title}</p>
        <p className="text-[34px] font-bold tabular-nums leading-none" style={{ color }}>{latest}{unit}</p>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 min-h-0 w-full flex-1">
        {[0, most / 2, most].map((value) => (
          <g key={value}>
            <path d={`M${left} ${y(value)}H${width - 16}`} stroke="#dedede" />
            <text x={left - 8} y={y(value) + 5} textAnchor="end" fontSize="14" fill="#6a6a70">{value}{unit}</text>
          </g>
        ))}
        <path d={`${path}L${x(points.length - 1)} ${y(0)}L${left} ${y(0)}Z`} fill={color} fillOpacity=".12" />
        <path d={path} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" />
        <circle cx={x(points.length - 1)} cy={y(latest)} r="6" fill={color} />
        {labels.map((index) => (
          <text key={index} x={x(index)} y={height - 5} textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"} fontSize="14" fill="#6a6a70">
            {points[index]?.time}
          </text>
        ))}
      </svg>
    </div>
  );
}

function ReleasesPage({ page }: { readonly page: Extract<Page, { page: "releases" }> }) {
  return (
    <div className="h-full bg-white px-7 py-5 text-[#1d1d1f]">
      <p className="text-[19px] font-semibold">Shop releases</p>
      <ul className="mt-2">
        {page.releases.map((release) => (
          <li key={release.name} className="flex gap-5 border-t border-[#e8e8e8] py-3.5 first:border-t-0">
            <span className="w-10 text-[17px] font-semibold">{release.name}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[15.5px]">{release.note}</p>
              <p className="text-[13.5px] text-[#6a6a70]">{release.when}</p>
            </div>
            {release.live ? <span className="h-fit rounded-md bg-[#25805d] px-2 py-0.5 text-[13px] font-semibold text-white">Live</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TablePage({ page }: { readonly page: Extract<Page, { page: "table" }> }) {
  return (
    <div className="h-full bg-white px-7 py-5 text-[#1d1d1f]">
      <p className="text-[19px] font-semibold">{page.title}</p>
      <table className="mt-3 w-full text-left text-[16px]">
        <thead>
          <tr>
            {page.columns.map((column) => (
              <th key={column} className="border-b border-[#dcdedc] py-2 pr-3 text-[13.5px] font-semibold text-[#6a6a70]">{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {page.rows.map(({ cells, isMarked }, row) => (
            <tr key={row} className={isMarked ? "bg-[#fde8e4] font-semibold text-[#a32a1c]" : ""}>
              {cells.map((cell, column) => (
                <td key={column} className="border-b border-[#ececec] px-1.5 py-2.5 pr-3">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BrowserContent({ page }: { readonly page: BrowserPage }) {
  switch (page.page) {
    case "shop":
      return <ShopPage page={page} />;
    case "graphs":
      return <ChartPage title="Disk on shop-1" unit="%" most={100} points={page.points.map(({ time, diskPercent }) => ({ time, value: diskPercent }))} />;
    case "chart":
      return <ChartPage title={page.title} unit="" most={page.most} points={page.points} />;
    case "table":
      return <TablePage page={page} />;
    case "releases":
      return <ReleasesPage page={page} />;
  }
}

export function ChatContent({ messages, typing }: Typing & { readonly messages: readonly string[] }) {
  const typed = typing?.into === "chat" ? typing.text : "";
  return (
    <div className="flex h-full flex-col justify-end gap-2 bg-[#f7f7fa] px-6 py-5 text-[15.5px] text-[#1d1d1f]">
      {messages.map((message, index) => (
        <p key={index} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[#5a49d2] px-4 py-2 text-white">{message}</p>
      ))}
      <div className="mt-2 min-h-[38px] rounded-xl bg-white px-3.5 py-2 leading-snug shadow-[inset_0_0_0_.5px_rgba(0,0,0,.18)]">
        {typed}
        <span className="ml-px inline-block h-[17px] w-px bg-[#1d1d1f] align-text-bottom" />
      </div>
    </div>
  );
}
