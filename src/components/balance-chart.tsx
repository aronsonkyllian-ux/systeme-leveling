"use client";

import type { BalancePoint, BalanceTimeline } from "@/lib/finance";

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
  return `${rounded < 0 ? "−" : rounded > 0 ? "+" : ""}${Math.abs(rounded).toLocaleString("fr-FR")} €`;
}

/** Fritsch-Carlson monotone cubic spline : lisse, élégante, sans jamais dépasser les vraies valeurs. */
function monotonePath(coords: { x: number; y: number }[]): string {
  const n = coords.length;
  if (n === 0) return "";
  if (n === 1) return `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`;
  if (n === 2) {
    const mx = (coords[0].x + coords[1].x) / 2;
    return `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)} C${mx.toFixed(1)},${coords[0].y.toFixed(1)} ${mx.toFixed(1)},${coords[1].y.toFixed(1)} ${coords[1].x.toFixed(1)},${coords[1].y.toFixed(1)}`;
  }

  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = Math.max(0.001, coords[i + 1].x - coords[i].x);
    dy[i] = coords[i + 1].y - coords[i].y;
    m[i] = dy[i] / dx[i];
  }

  const t: number[] = new Array(n).fill(0);
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) {
      t[i] = 0;
    } else {
      t[i] = (m[i - 1] + m[i]) / 2;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(m[i]) < 1e-6) {
      t[i] = 0;
      t[i + 1] = 0;
    } else {
      const a = t[i] / m[i];
      const b = t[i + 1] / m[i];
      const s = a * a + b * b;
      if (s > 9) {
        const k = 3 / Math.sqrt(s);
        t[i] = k * a * m[i];
        t[i + 1] = k * b * m[i];
      }
    }
  }

  let d = `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const c1x = coords[i].x + h;
    const c1y = coords[i].y + t[i] * h;
    const c2x = coords[i + 1].x - h;
    const c2y = coords[i + 1].y - t[i + 1] * h;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${coords[i + 1].x.toFixed(1)},${coords[i + 1].y.toFixed(1)}`;
  }
  return d;
}

export function BalanceChart({ timeline, today }: { timeline: BalanceTimeline; today: string }) {
  const points = timeline.points;
  if (points.length < 2) return null;

  const width = 340;
  const height = 204;
  const padL = 48;
  const padR = 14;
  const padT = 22;
  const padB = 26;

  const values = points.map((p) => p.value);
  const rawMin = Math.min(0, ...values);
  const rawMax = Math.max(0, ...values);
  const span = Math.max(100, rawMax - rawMin);
  const min = rawMin - span * 0.14;
  const max = rawMax + span * 0.18;

  const start = dayNum(points[0].date);
  const endDay = dayNum(points[points.length - 1].date);
  const x = (date: string) => padL + ((dayNum(date) - start) / Math.max(1, endDay - start)) * (width - padL - padR);
  const y = (value: number) => padT + (1 - (value - min) / (max - min)) * (height - padT - padB);
  const zeroY = y(0);

  // Sélectionne les points clés (départ, aujourd'hui, chaque mouvement, arrivée) pour une vraie courbe fluide.
  const todayIndex = Math.max(0, points.findIndex((p) => p.date >= today));
  const todayPoint = points[todayIndex] ?? points[0];
  const lastPoint = points[points.length - 1];

  const keyPoints: BalancePoint[] = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const prev = i > 0 ? points[i - 1] : null;
    const isEdge = i === 0 || i === points.length - 1 || i === todayIndex;
    const hasEvent = p.events.length > 0;
    const changed = prev != null && Math.abs(p.value - prev.value) > 0.01;
    if (isEdge || hasEvent || changed) {
      keyPoints.push(p);
    }
  }

  const coords = keyPoints.map((p) => ({ x: x(p.date), y: y(p.value), point: p }));
  const line = monotonePath(coords);
  const area = `${line} L${coords[coords.length - 1].x.toFixed(1)},${zeroY.toFixed(1)} L${coords[0].x.toFixed(1)},${zeroY.toFixed(1)} Z`;

  const maxVal = Math.max(...values);
  const minVal = Math.min(...values);
  const ticks = [maxVal, 0, minVal].filter((v, i, arr) => arr.findIndex((w) => Math.abs(w - v) < 50) === i);
  const dateTicks = [points[0], points[Math.floor(points.length / 2)], lastPoint];

  const todayX = x(todayPoint.date);
  const todayY = y(todayPoint.value);
  const endX = x(lastPoint.date);
  const endY = y(lastPoint.value);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible" role="img" aria-label="Courbe du solde jusqu'à la paye cible">
      <defs>
        <linearGradient id="bal-fill-pos" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="bal-fill-neg" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#fb7185" stopOpacity="0.03" />
          <stop offset="100%" stopColor="#fb7185" stopOpacity="0.28" />
        </linearGradient>
        <clipPath id="bal-clip-above">
          <rect x={padL - 4} y={0} width={width - padL - padR + 8} height={Math.max(0, zeroY)} />
        </clipPath>
        <clipPath id="bal-clip-below">
          <rect x={padL - 4} y={zeroY} width={width - padL - padR + 8} height={Math.max(0, height - zeroY)} />
        </clipPath>
        <filter id="bal-glow" x="-15%" y="-25%" width="130%" height="150%">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Repères Y discrets + ligne 0 € nette */}
      {ticks.map((tick) => {
        const ty = y(tick);
        const isZero = tick === 0;
        return (
          <g key={tick}>
            <line
              x1={padL}
              x2={width - padR}
              y1={ty}
              y2={ty}
              stroke={isZero ? "rgba(248, 250, 252, 0.22)" : "rgba(255, 255, 255, 0.05)"}
              strokeDasharray={isZero ? "4 4" : undefined}
            />
            <text
              x={padL - 8}
              y={ty + 3.5}
              textAnchor="end"
              fontSize="9.5"
              fontWeight={isZero ? "600" : "400"}
              fill={isZero ? "rgba(248, 250, 252, 0.78)" : "rgba(139, 149, 167, 0.72)"}
            >
              {isZero ? "0 €" : compact(tick)}
            </text>
          </g>
        );
      })}

      {/* Remplissage dégradé menthe au-dessus de 0 €, corail doux sous 0 € */}
      <path d={area} fill="url(#bal-fill-pos)" clipPath="url(#bal-clip-above)" />
      <path d={area} fill="url(#bal-fill-neg)" clipPath="url(#bal-clip-below)" />

      {/* Courbe fluide lumineuse bicolore */}
      <path
        d={line}
        fill="none"
        stroke="#34d399"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        clipPath="url(#bal-clip-above)"
        filter="url(#bal-glow)"
        className="chart-line"
      />
      <path
        d={line}
        fill="none"
        stroke="#fb7185"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        clipPath="url(#bal-clip-below)"
        filter="url(#bal-glow)"
        className="chart-line"
      />

      {/* Marqueur Aujourd'hui */}
      <g>
        <line
          x1={todayX}
          x2={todayX}
          y1={padT - 4}
          y2={height - padB}
          stroke="rgba(248, 250, 252, 0.14)"
          strokeDasharray="2 3"
        />
        <circle cx={todayX} cy={todayY} r="8" fill="rgba(56, 189, 248, 0.18)" />
        <circle cx={todayX} cy={todayY} r="4" fill="#f8fafc" stroke="#38bdf8" strokeWidth="2" />
        <text
          x={Math.min(Math.max(todayX, padL + 16), width - padR - 20)}
          y={12}
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="600"
          fill="rgba(248, 250, 252, 0.78)"
        >
          Auj.
        </text>
      </g>

      {/* Marqueur d'arrivée (passage dans le vert) */}
      <g>
        <circle
          cx={endX}
          cy={endY}
          r="7.5"
          fill={lastPoint.value >= 0 ? "rgba(52, 211, 153, 0.24)" : "rgba(251, 113, 133, 0.24)"}
        />
        <circle
          cx={endX}
          cy={endY}
          r="4"
          fill={lastPoint.value >= 0 ? "#34d399" : "#fb7185"}
          stroke="#06070b"
          strokeWidth="1.5"
        />
      </g>

      {/* Dates X */}
      {dateTicks.map((p, i) => (
        <text
          key={p.date}
          x={x(p.date)}
          y={height - 4}
          textAnchor={i === 0 ? "start" : i === dateTicks.length - 1 ? "end" : "middle"}
          fontSize="9.5"
          fill="rgba(139, 149, 167, 0.72)"
        >
          {shortDate(p.date)}
        </text>
      ))}
    </svg>
  );
}
