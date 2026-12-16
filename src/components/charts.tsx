"use client";

import { euro } from "@/components/kit";

export function Donut({ slices, center, sub }: { slices: { label: string; value: number; color: string }[]; center: string; sub?: string }) {
  const total = slices.reduce((sum, slice) => sum + Math.max(0, slice.value), 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[220px]">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={`Répartition : ${center}`}>
        <circle cx="50" cy="50" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="11" />
        {total > 0
          ? slices.map((slice) => {
              const length = (Math.max(0, slice.value) / total) * circumference;
              const gap = slices.length > 1 ? Math.min(1.2, length / 3) : 0;
              const element = (
                <circle
                  key={slice.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth="11"
                  strokeLinecap="butt"
                  strokeDasharray={`${Math.max(0, length - gap)} ${circumference}`}
                  strokeDashoffset={-offset}
                  className="donut-slice"
                  style={{ filter: `drop-shadow(0 0 3px ${slice.color}88)` }}
                />
              );
              offset += length;
              return element;
            })
          : null}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <p className="text-xl font-semibold tabular-nums">{center}</p>
        {sub ? <p className="text-xs text-white/60">{sub}</p> : null}
      </div>
    </div>
  );
}

function shortMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("fr-FR", { month: "short" }).replace(".", "");
}

export function YearChart({ points }: { points: { month: string; income: number; spending: number; saved: number }[] }) {
  const width = 340;
  const height = 170;
  const padL = 8;
  const padR = 8;
  const padT = 12;
  const padB = 22;
  const max = Math.max(1, ...points.flatMap((point) => [point.income, point.spending, point.saved]));
  const x = (index: number) => padL + (index / Math.max(1, points.length - 1)) * (width - padL - padR);
  const y = (value: number) => padT + (1 - value / max) * (height - padT - padB);
  const path = (key: "income" | "spending" | "saved") =>
    points.map((point, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(point[key]).toFixed(1)}`).join(" ");
  const area = `${path("income")} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const series = [
    { key: "income" as const, label: "Revenus", color: "#34d399" },
    { key: "spending" as const, label: "Dépenses", color: "#fb7185" },
    { key: "saved" as const, label: "Mis de côté", color: "#22d3ee" },
  ];
  const hasData = points.some((point) => point.income || point.spending || point.saved);
  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Revenus, dépenses et épargne sur 12 mois">
        <defs>
          <linearGradient id="year-income" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((ratio) => (
          <line key={ratio} x1={padL} x2={width - padR} y1={y(max * ratio)} y2={y(max * ratio)} stroke="rgba(255,255,255,0.07)" />
        ))}
        {hasData ? <path d={area} fill="url(#year-income)" /> : null}
        {hasData
          ? series.map((item) => (
              <path key={item.key} d={path(item.key)} fill="none" stroke={item.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="chart-line" style={{ filter: `drop-shadow(0 0 4px ${item.color}aa)` }} />
            ))
          : null}
        {points.map((point, index) =>
          index % 2 === points.length % 2 || index === points.length - 1 ? (
            <text key={point.month} x={x(index)} y={height - 6} textAnchor="middle" className="chart-label">
              {shortMonth(point.month)}
            </text>
          ) : null,
        )}
      </svg>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-white/70">
        {series.map((item) => (
          <span key={item.key} className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: item.color, boxShadow: `0 0 6px ${item.color}` }} />
            {item.label}
          </span>
        ))}
      </div>
      {!hasData ? <p className="mt-2 text-xs text-white/50">La courbe se remplit au fil des mois.</p> : null}
    </div>
  );
}

export function StackedBars({ rows }: { rows: { month: string; a: number; b: number }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.a + row.b));
  return (
    <div className="flex h-40 items-end gap-1.5" role="img" aria-label="Versements par mois">
      {rows.map((row) => {
        const total = row.a + row.b;
        return (
          <div key={row.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${shortMonth(row.month)} : ${euro(total)}`}>
            <div className="flex w-full max-w-7 flex-col justify-end overflow-hidden rounded-md" style={{ height: `${(total / max) * 100}%` }}>
              <div className="bar-grow w-full bg-gradient-to-t from-violet-500 to-violet-300" style={{ height: total ? `${(row.b / total) * 100}%` : 0 }} />
              <div className="bar-grow w-full bg-gradient-to-t from-cyan-500 to-cyan-300" style={{ height: total ? `${(row.a / total) * 100}%` : 0 }} />
            </div>
            <span className="text-[10px] text-white/55">{shortMonth(row.month)}</span>
          </div>
        );
      })}
    </div>
  );
}
