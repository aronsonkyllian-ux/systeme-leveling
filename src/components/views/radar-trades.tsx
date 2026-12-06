"use client";

import { useMemo, useState } from "react";
import { SystemPanel } from "@/components/system-panel";
import { formatEUR } from "@/lib/format";
import {
  formatCompactUsd,
  formatFunding,
  formatLeverage,
  formatParisDateTime,
  formatPctPoints,
  formatPrice,
  formatR,
  formatSignedEur,
  isTradeStale,
  pnlPercent,
  positionsForKind,
  sideFrLabel,
  type EquityPoint,
  type RadarTrade,
  type TradeKind,
  type TradePosition,
  type TradeSignal,
  type TradeStats,
  type TradeZone,
} from "@/lib/radar";

function allowedLabel(value: string | null): string {
  if (!value) return "—";
  const lower = value.toLowerCase();
  if (lower === "short" || lower === "vente") return "vente";
  if (lower === "long" || lower === "achat") return "achat";
  if (lower === "both" || lower === "les deux") return "les deux";
  return value;
}

function trendLabel(value: string | null): string {
  if (value === "baisse") return "Baisse";
  if (value === "hausse") return "Hausse";
  if (value === "flou") return "Flou";
  return value || "—";
}

function resultLabel(result: TradePosition["result"]): string {
  if (result === "gagnant") return "Gagnant";
  if (result === "perdant") return "Perdant";
  if (result === "ouvert") return "Ouvert";
  if (result === "temps") return "Temps";
  return "—";
}

function formatZone(zone: TradeZone): string {
  const lo = formatPrice(zone.lo);
  const hi = formatPrice(zone.hi);
  const range = zone.lo != null && zone.hi != null && zone.lo !== zone.hi ? `${lo} – ${hi}` : lo !== "—" ? lo : hi;
  const force = zone.force != null ? `force ${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(zone.force)}` : "";
  const niveaux = zone.niveaux.join(", ");
  return [range, force, niveaux].filter(Boolean).join(" · ");
}

function ModeSwitch({ mode, onChange }: { mode: TradeKind; onChange: (mode: TradeKind) => void }) {
  return (
    <div className="radar-toggle" role="tablist" aria-label="Compte affiché">
      <button type="button" role="tab" aria-selected={mode === "live"} className="radar-toggle-btn" onClick={() => onChange("live")}>
        Live
      </button>
      <button type="button" role="tab" aria-selected={mode === "retro"} className="radar-toggle-btn" onClick={() => onChange("retro")}>
        Rétro-test 180 j
      </button>
    </div>
  );
}

function AccountCard({ stats, capital }: { stats: TradeStats; capital: number | null }) {
  const pct = pnlPercent(stats.pnlEur, capital ?? stats.equityEur);
  const win = stats.winRate;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <div className="sys-stat">
        <p className="sys-kicker">Équité</p>
        <p className="font-mono text-xl">{stats.equityEur == null ? "—" : formatEUR(stats.equityEur)}</p>
      </div>
      <div className="sys-stat">
        <p className="sys-kicker">P&L</p>
        <p className={`font-mono text-xl ${stats.pnlEur != null && stats.pnlEur > 0 ? "text-sys-cyan" : stats.pnlEur != null && stats.pnlEur < 0 ? "text-sys-danger" : ""}`}>
          {formatSignedEur(stats.pnlEur)}
        </p>
        <p className="text-xs text-sys-dim">{pct == null ? "—" : formatPctPoints(pct)}</p>
      </div>
      <div className="sys-stat">
        <p className="sys-kicker">Taux de réussite</p>
        <p className="font-mono text-xl">{formatPctPoints(win)}</p>
      </div>
      <div className="sys-stat">
        <p className="sys-kicker">R moyen</p>
        <p className="font-mono text-xl">{formatR(stats.avgR)}</p>
      </div>
      <div className="sys-stat">
        <p className="sys-kicker">Max drawdown</p>
        <p className="font-mono text-xl">{formatPctPoints(stats.maxDdPct)}</p>
      </div>
      <div className="sys-stat">
        <p className="sys-kicker">Trades</p>
        <p className="font-mono text-xl">{stats.nTrades}</p>
        <p className="text-xs leading-5 text-sys-dim">
          {stats.nOpen ? `${stats.nOpen} ouvert${stats.nOpen > 1 ? "s" : ""} · ` : ""}
          {stats.nWin} gagnant{stats.nWin > 1 ? "s" : ""} · {stats.nLoss} perdant{stats.nLoss > 1 ? "s" : ""}
          {stats.nTime ? ` · ${stats.nTime} temps` : ""}
          {stats.nPositive > 0 && stats.nPositive !== stats.nWin ? ` · ${stats.nPositive} positifs` : ""}
        </p>
      </div>
    </div>
  );
}

function EquityChart({ points, capital, mode }: { points: EquityPoint[]; capital: number | null; mode: TradeKind }) {
  const parsed = useMemo(() => {
    return points
      .map((point) => ({ t: Date.parse(point.t), eur: point.eur, raw: point.t }))
      .filter((point) => Number.isFinite(point.t) && Number.isFinite(point.eur));
  }, [points]);

  if (mode === "live" && parsed.length <= 1) {
    return (
      <p className="mt-3 text-sm leading-6 text-sys-dim">
        Aucun trade live pour l&apos;instant. Le compte papier reste à {capital == null ? "son capital de départ" : formatEUR(capital)}.
      </p>
    );
  }
  if (parsed.length === 0) {
    return <p className="mt-3 text-sm text-sys-dim">Pas encore de courbe pour ce compte.</p>;
  }

  const width = 320;
  const height = 148;
  const padL = 42;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const xs = parsed.map((point) => point.t);
  const ys = parsed.map((point) => point.eur);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys, capital ?? ys[0]);
  const maxY = Math.max(...ys, capital ?? ys[0]);
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const xOf = (t: number) => padL + ((t - minX) / spanX) * (width - padL - padR);
  const yOf = (value: number) => padT + (1 - (value - minY) / spanY) * (height - padT - padB);
  const line = parsed.map((point, index) => `${index === 0 ? "M" : "L"} ${xOf(point.t).toFixed(1)} ${yOf(point.eur).toFixed(1)}`).join(" ");
  const area = `${line} L ${xOf(parsed[parsed.length - 1].t).toFixed(1)} ${yOf(minY).toFixed(1)} L ${xOf(parsed[0].t).toFixed(1)} ${yOf(minY).toFixed(1)} Z`;
  const last = parsed[parsed.length - 1];
  const startLabel = formatParisDateTime(parsed[0].raw).replace(/,?\s+\d{2}:\d{2}$/, "");
  const endLabel = formatParisDateTime(last.raw).replace(/,?\s+\d{2}:\d{2}$/, "");

  return (
    <svg
      className="radar-chart mt-3"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Courbe du compte ${mode === "live" ? "live" : "rétro-test"}, ${formatEUR(last.eur)}`}
    >
      <defs>
        <linearGradient id="radar-equity-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#a855f7" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#a855f7" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {capital != null ? (
        <line
          className="radar-chart-base"
          x1={padL}
          x2={width - padR}
          y1={yOf(capital)}
          y2={yOf(capital)}
        />
      ) : null}
      <path d={area} fill="url(#radar-equity-fill)" />
      <path d={line} className="radar-chart-line" />
      <circle cx={xOf(last.t)} cy={yOf(last.eur)} r="3.2" className="radar-chart-dot" />
      <text x={padL} y={12} className="radar-chart-caption">
        {formatEUR(maxY)}
      </text>
      <text x={padL} y={height - 8} className="radar-chart-caption">
        {startLabel}
      </text>
      <text x={width - padR} y={height - 8} className="radar-chart-caption" textAnchor="end">
        {endLabel}
      </text>
    </svg>
  );
}

function SignalCard({ signal }: { signal: TradeSignal }) {
  const rows: [string, string][] = [
    ["Entrée", formatPrice(signal.entry)],
    ["SL", formatPrice(signal.sl)],
    ["TP", formatPrice(signal.tp)],
    ["Levier", formatLeverage(signal.leverage)],
    ["RR", signal.rr == null ? "—" : new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(signal.rr)],
    ["Risque", signal.riskEur == null ? "—" : formatEUR(signal.riskEur)],
    ["Liq. estimée", formatPrice(signal.liqEstimee)],
  ];
  if (signal.contracts != null) rows.push(["Contrats", formatPrice(signal.contracts)]);
  return (
    <article className="radar-signal">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-medium">{signal.pair || "Signal"}</h3>
        <span className={`radar-side ${signal.side === "short" ? "radar-side-short" : "radar-side-long"}`}>
          {signal.sideFr || sideFrLabel(signal.side) || "—"}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="sys-kicker">{label}</dt>
            <dd className="font-mono text-sm">{value}</dd>
          </div>
        ))}
      </dl>
      {signal.reasons.length > 0 ? (
        <ul className="mt-3 grid gap-1.5">
          {signal.reasons.map((reason) => (
            <li key={reason} className="text-sm leading-6 text-sys-dim">
              {reason}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

function PositionRow({ position }: { position: TradePosition }) {
  return (
    <li className="radar-trade">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">
            {position.pair} · {position.sideFr || sideFrLabel(position.side) || "—"}
          </p>
          <p className="text-xs text-sys-dim">
            {position.date ? formatParisDateTime(position.date) : "—"}
            {position.exitDate ? ` → ${formatParisDateTime(position.exitDate)}` : ""}
          </p>
        </div>
        <span className={`radar-result radar-result-${position.result ?? "unknown"}`}>{resultLabel(position.result)}</span>
      </div>
      <p className="mt-2 font-mono text-xs leading-5 text-sys-dim">
        Entrée {formatPrice(position.entry)} · SL {formatPrice(position.sl)} · TP {formatPrice(position.tp)}
        {position.exit != null ? ` · Sortie ${formatPrice(position.exit)}` : ""}
        {position.leverage != null ? ` · ${formatLeverage(position.leverage)}` : ""}
      </p>
      <p className={`mt-1 font-mono text-sm ${position.pnlEur != null && position.pnlEur > 0 ? "text-sys-cyan" : position.pnlEur != null && position.pnlEur < 0 ? "text-sys-danger" : ""}`}>
        {formatSignedEur(position.pnlEur)} · {formatR(position.r)}
      </p>
    </li>
  );
}

export function RadarTrades({ trade }: { trade: RadarTrade }) {
  const [mode, setMode] = useState<TradeKind>("live");
  const stats = mode === "live" ? trade.stats : trade.statsRetro;
  const curve = mode === "live" ? trade.equityCurve : trade.equityCurveRetro;
  const positions = positionsForKind(trade.history, mode);
  const stale = isTradeStale(trade.updatedAt);
  const stamp = trade.updatedAt ?? "";

  return (
    <div className="grid gap-4">
      <SystemPanel kicker="trades papier à levier" title="Compte fictif">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            {stamp ? (
              <p className="text-sm text-sys-dim">
                Mis à jour le {formatParisDateTime(stamp)}
                <span className="ml-1 text-[11px] opacity-80">(heure de Paris)</span>
              </p>
            ) : (
              <p className="text-sm text-sys-dim">Heure de mise à jour indisponible.</p>
            )}
            <p className="mt-1 text-xs text-sys-dim">
              Capital {trade.capitalEur == null ? "—" : formatEUR(trade.capitalEur)}
              {trade.riskPct != null ? ` · risque ${formatPctPoints(trade.riskPct)} par trade` : ""}
            </p>
          </div>
          <ModeSwitch mode={mode} onChange={setMode} />
        </div>
        {stale ? (
          <p className="mt-2 text-sm text-amber-100">Dernière mise à jour il y a plus de 3 h — le carnet papier peut être dépassé.</p>
        ) : null}
        <p className="mt-3 text-[11px] leading-5 text-sys-dim">Papier — pas un conseil financier</p>
        <div className="mt-4">
          <AccountCard stats={stats} capital={trade.capitalEur} />
        </div>
        <EquityChart points={curve} capital={trade.capitalEur} mode={mode} />
      </SystemPanel>

      <SystemPanel kicker="signaux" title="Positions à ouvrir">
        {trade.signals.length === 0 ? (
          <p className="text-sm text-sys-dim">Aucun signal.</p>
        ) : (
          <div className="grid gap-3">
            {trade.signals.map((signal, index) => (
              <SignalCard key={`${signal.pair}-${signal.side}-${index}`} signal={signal} />
            ))}
          </div>
        )}
      </SystemPanel>

      <SystemPanel kicker={mode === "live" ? "historique live" : "historique rétro-test"} title="Positions">
        {positions.length === 0 ? (
          <p className="text-sm text-sys-dim">
            {mode === "live" ? "Aucune position live pour le moment." : "Aucun trade dans le rétro-test."}
          </p>
        ) : (
          <ol className="grid gap-2">
            {positions.map((position, index) => (
              <PositionRow key={`${position.kind}-${position.date}-${position.pair}-${index}`} position={position} />
            ))}
          </ol>
        )}
      </SystemPanel>

      {trade.pairs.length > 0 ? (
        <SystemPanel kicker="marchés suivis" title="Détail par paire">
          <div className="grid gap-2">
            {trade.pairs.map((pair) => (
              <details key={pair.pair} className="radar-pair">
                <summary className="cursor-pointer">
                  <span className="font-medium">{pair.pair}</span>
                  <span className="ml-2 font-mono text-sm text-sys-dim">
                    {formatPrice(pair.price)} · {trendLabel(pair.trend)} · {allowedLabel(pair.sideAllowed)} autorisé
                  </span>
                </summary>
                <div className="mt-3 grid gap-3">
                  {pair.why ? <p className="text-sm leading-6">{pair.why}</p> : null}
                  {pair.resistances.length > 0 ? (
                    <div>
                      <p className="sys-kicker">Résistances</p>
                      <ul className="mt-1 grid gap-1 text-sm leading-6">
                        {pair.resistances.map((zone, index) => (
                          <li key={`r-${index}`}>{formatZone(zone)}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {pair.supports.length > 0 ? (
                    <div>
                      <p className="sys-kicker">Supports</p>
                      <ul className="mt-1 grid gap-1 text-sm leading-6">
                        {pair.supports.map((zone, index) => (
                          <li key={`s-${index}`}>{formatZone(zone)}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {pair.flow ? (
                    <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                      {[
                        ["Imbalance carnet", pair.flow.bookImbalance == null ? "—" : new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(pair.flow.bookImbalance)],
                        ["Taker 3 h achat", formatCompactUsd(pair.flow.taker3hBuyUsdt)],
                        ["Taker 3 h vente", formatCompactUsd(pair.flow.taker3hSellUsdt)],
                        ["CVD 1 h", formatCompactUsd(pair.flow.cvd1hUsdt)],
                        ["OI 4 h", formatPctPoints(pair.flow.oiChg4hPct)],
                        ["Long/short", pair.flow.longShortRatio == null ? "—" : new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(pair.flow.longShortRatio)],
                        ["Funding", formatFunding(pair.flow.funding)],
                        ["Liq. 1 h", formatCompactUsd(pair.flow.liq1hUsdt)],
                        ["Confirmé pour", pair.flow.confirmedFor || "—"],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt className="sys-kicker">{label}</dt>
                          <dd className="font-mono">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  {pair.blocks.length > 0 ? (
                    <div>
                      <p className="sys-kicker">Blocs</p>
                      <ul className="mt-1 grid gap-1 text-sm leading-6">
                        {pair.blocks.map((block) => (
                          <li key={block}>{block}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </details>
            ))}
          </div>
        </SystemPanel>
      ) : null}

      {trade.notes.length > 0 ? (
        <SystemPanel kicker="notes" title="Limites du papier">
          <ul className="grid gap-2">
            {trade.notes.map((note) => (
              <li key={note} className="text-sm leading-6 text-sys-dim">
                {note}
              </li>
            ))}
          </ul>
        </SystemPanel>
      ) : null}
    </div>
  );
}
