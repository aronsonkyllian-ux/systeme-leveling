"use client";

import type { BalanceTimeline } from "@/lib/finance";

function dayNum(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

function shortDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${new Date(2026, m - 1, 1).toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")}`;
}

function compact(value: number): string {
  const rounded = Math.round(value);
  return `${rounded < 0 ? "−" : ""}${Math.abs(rounded).toLocaleString("fr-FR")} €`;
}

export function BalanceChart({ timeline, today }: { timeline: BalanceTimeline; today: string }) {
  const points = timeline.points;
  if (points.length < 2) return null;
  const width = 340;
  const height = 224;
  const padL = 50;
  const padR = 12;
  const padT = 18;
  const padB = 24;
  const values = points.map((p) => p.value);
  let min = Math.min(0, ...values);
  let max = Math.max(0, ...values);
  const span = Math.max(1, max - min);
  min -= span * 0.12;
  max += span * 0.18;
  const start = dayNum(points[0].date);
  const endDay = dayNum(points[points.length - 1].date);
  const x = (date: string) => padL + ((dayNum(date) - start) / Math.max(1, endDay - start)) * (width - padL - padR);
  const y = (value: number) => padT + 6 + (1 - (value - min) / (max - min)) * (height - padT - 6 - padB);

  // Escaliers : le solde reste constant puis saute aux rentrées et prélèvements.
  const stepPath = (list: typeof points) =>
    list
      .map((p, i) => (i === 0 ? `M${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}` : `H${x(p.date).toFixed(1)} V${y(p.value).toFixed(1)}`))
      .join(" ");
  const todayIndex = Math.max(0, points.findIndex((p) => p.date >= today));
  const past = points.slice(0, todayIndex + 1);
  const future = points.slice(todayIndex);
  const area = `${stepPath(points)} L${x(points[points.length - 1].date).toFixed(1)},${y(Math.max(min, Math.min(0, max))).toFixed(1)} L${x(points[0].date).toFixed(1)},${y(Math.max(min, Math.min(0, max))).toFixed(1)} Z`;

  const ticks = [Math.max(...values), 0, Math.min(...values)].filter((v, i, arr) => arr.findIndex((w) => Math.abs(w - v) < 1) === i);
  const dateTicks = [points[0], points[Math.floor(points.length / 2)], points[points.length - 1]];

  // Étiquettes des mouvements prévus, décalées pour ne pas se chevaucher.
  const labelled = points
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.events.some((e) => e.label !== "Dépenses"));
  const lanes = new Map<string, number>();
  {
    let lastLabelX = -100;
    let lane = 0;
    for (const { p } of labelled) {
      const px = x(p.date);
      lane = px - lastLabelX < 62 ? (lane + 1) % 2 : 0;
      lastLabelX = px;
      lanes.set(p.date, lane);
    }
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Solde jour par jour jusqu'à la paye cible">
      <defs>
        <linearGradient id="balance-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={padL}
            x2={width - padR}
            y1={y(tick)}
            y2={y(tick)}
            stroke={tick === 0 ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.08)"}
            strokeDasharray={tick === 0 ? "4 4" : undefined}
          />
          <text x={padL - 6} y={tick === Math.max(...values) && tick !== 0 ? y(tick) - 5 : tick === Math.min(...values) && tick !== 0 ? y(tick) + 11 : y(tick) + 3.5} textAnchor="end" fontSize="10" fill={tick === 0 ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.5)"}>
            {tick === 0 ? "0 €" : compact(tick)}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#balance-area)" />
      {past.length > 1 ? <path d={stepPath(past)} fill="none" stroke="#67e8f9" strokeWidth="2.4" strokeLinejoin="round" /> : null}
      {future.length > 1 ? (
        <path d={stepPath(future)} fill="none" stroke="#c4b5fd" strokeWidth="2.2" strokeDasharray="5 4" strokeLinejoin="round" />
      ) : null}
      {labelled.map(({ p }) => {
        const px = x(p.date);
        const main = p.events.filter((e) => e.label !== "Dépenses");
        const positive = main.reduce((a, e) => a + e.amount, 0) >= 0;
        return (
          <g key={p.date}>
            <circle cx={px} cy={y(p.value)} r="3.2" fill={positive ? "#34d399" : "#fb7185"} stroke="#0b1026" strokeWidth="1" />
          </g>
        );
      })}
      {todayIndex >= 0 && points[todayIndex] ? (
        <g>
          <line x1={x(points[todayIndex].date)} x2={x(points[todayIndex].date)} y1={padT - 4} y2={height - padB} stroke="rgba(255,255,255,0.35)" strokeDasharray="2 3" />
          <circle cx={x(points[todayIndex].date)} cy={y(points[todayIndex].value)} r="4.5" fill="#fff" stroke="#22d3ee" strokeWidth="2" />
          <text
            x={Math.min(Math.max(x(points[todayIndex].date), padL + 16), width - padR - 18)}
            y={11}
            textAnchor="middle"
            fontSize="9.5"
            fill="rgba(255,255,255,0.8)"
          >
            aujourd&apos;hui
          </text>
        </g>
      ) : null}
      {dateTicks.map((p, i) => (
        <text
          key={p.date}
          x={x(p.date)}
          y={height - 2}
          textAnchor={i === 0 ? "start" : i === dateTicks.length - 1 ? "end" : "middle"}
          fontSize="10"
          fill="rgba(255,255,255,0.55)"
        >
          {shortDate(p.date)}
        </text>
      ))}
    </svg>
  );
}
