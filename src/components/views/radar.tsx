"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { SystemPanel } from "@/components/system-panel";
import {
  fearGreedLabel,
  formatParisDay,
  formatParisStamp,
  formatSignedUsd,
  formatUsd,
  isRadarStale,
  lightLabel,
  loadRadar,
  recentHistory,
  type RadarHistoryEntry,
  type RadarLight,
  type RadarSide,
  type RadarState,
} from "@/lib/radar";
import { RadarTrades } from "@/components/views/radar-trades";

type Live = "loading" | "ok" | "offline" | "empty";

function lightClass(light: RadarLight | null): string {
  if (light === "green") return "radar-card-green";
  if (light === "orange") return "radar-card-orange";
  if (light === "red") return "radar-card-red";
  return "radar-card-unknown";
}

function LightBadge({ light, label }: { light: RadarLight | null; label: string }) {
  return (
    <span className={`radar-badge ${light ? `radar-badge-${light}` : "radar-badge-unknown"}`}>
      <span className="radar-dot" aria-hidden="true" />
      {label || lightLabel(light)}
    </span>
  );
}

function SideCard({ side, kicker, plan }: { side: RadarSide; kicker: string; plan?: boolean }) {
  const botOpen = side.bot && side.light === "green";
  return (
    <SystemPanel kicker={kicker} title={side.title} className={lightClass(side.light)}>
      <LightBadge light={side.light} label={side.label} />
      {side.coin ? <p className="mt-2 font-mono text-sm text-sys-cyan">{side.coin}</p> : null}
      {side.summary ? <p className="mt-3 text-sm leading-6">{side.summary}</p> : null}

      {side.reasons.length > 0 ? (
        <ul className="mt-4 grid gap-2">
          {side.reasons.map((reason, index) => (
            <li key={`${index}-${reason.text.slice(0, 24)}`} className="radar-reason">
              <p className="text-sm leading-6">{reason.text}</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs text-sys-dim">
                {reason.value ? <span className="font-mono text-sys-cyan">{reason.value}</span> : null}
                {reason.source ? (
                  reason.url ? (
                    <a href={reason.url} target="_blank" rel="noreferrer" className="underline decoration-white/20 underline-offset-2">
                      {reason.source}
                    </a>
                  ) : (
                    <span>{reason.source}</span>
                  )
                ) : null}
              </p>
            </li>
          ))}
        </ul>
      ) : null}

      {plan && side.plan.length > 0 ? (
        <div className="mt-4">
          <p className="sys-kicker">Plan en 3 tranches</p>
          <ol className="mt-2 grid gap-2">
            {side.plan.map((tranche) => (
              <li key={tranche.tranche} className="radar-tranche">
                <span className="font-mono text-sm">{tranche.done ? "✓" : tranche.tranche}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{tranche.trigger || `Tranche ${tranche.tranche}`}</p>
                  <p className="text-xs text-sys-dim">
                    {tranche.amountEur && tranche.amountEur > 0
                      ? `${new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(tranche.amountEur)}`
                      : "Montant : à définir (le radar ne connaît pas ton budget)"}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {side.bot ? (
        botOpen ? (
          <div className="radar-bot mt-4">
            <p className="sys-kicker">Réglages du bot</p>
            <p className="mt-1 font-medium">
              {side.bot.pair || side.coin || "Paire"}
              {side.bot.budgetEur != null ? ` · budget ${side.bot.budgetEur} €` : ""}
            </p>
            <dl className="mt-2 grid gap-1.5">
              {side.bot.settings.map((setting) => (
                <div key={setting.name} className="flex flex-wrap justify-between gap-2 text-sm">
                  <dt className="text-sys-dim">{setting.name}</dt>
                  <dd className="font-mono">{setting.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-sys-dim">
              Réglages du bot {side.bot.pair ? `(${side.bot.pair})` : ""} — s&apos;affichent en grand dès que le feu passe au vert
            </summary>
            <div className="radar-bot mt-3">
              {side.bot.budgetEur != null ? <p className="text-sm">Budget {side.bot.budgetEur} €</p> : null}
              <dl className="mt-2 grid gap-1.5">
                {side.bot.settings.map((setting) => (
                  <div key={setting.name} className="flex flex-wrap justify-between gap-2 text-sm">
                    <dt className="text-sys-dim">{setting.name}</dt>
                    <dd className="font-mono">{setting.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </details>
        )
      ) : null}
    </SystemPanel>
  );
}

function MarketStrip({ state }: { state: RadarState }) {
  const items = [
    ["BTC", formatUsd(state.market.btc)],
    ["ETH", formatUsd(state.market.eth)],
    ["Fear & Greed", state.market.fng == null ? "—" : `${state.market.fng} · ${fearGreedLabel(state.market.fng)}`],
    ["Régime", state.market.regime ?? "—"],
  ] as const;
  return (
    <div className="radar-strip">
      {items.map(([label, value]) => (
        <div key={label} className="sys-stat">
          <p className="sys-kicker">{label}</p>
          <p className="font-mono text-sm sm:text-base">{value}</p>
        </div>
      ))}
      {state.market.ethRegime ? (
        <div className="sys-stat">
          <p className="sys-kicker">Régime ETH</p>
          <p className="font-mono text-sm sm:text-base">{state.market.ethRegime}</p>
        </div>
      ) : null}
      {state.market.etfBtc5 != null || state.market.etfEth5 != null ? (
        <div className="sys-stat">
          <p className="sys-kicker">ETF 5 j</p>
          <p className="font-mono text-sm sm:text-base">
            BTC {formatSignedUsd(state.market.etfBtc5)} · ETH {formatSignedUsd(state.market.etfEth5)}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function HistoryTimeline({ entries }: { entries: RadarHistoryEntry[] }) {
  const rows = [...recentHistory(entries)].reverse();
  if (rows.length === 0) return <p className="text-sm text-sys-dim">Pas encore d&apos;historique.</p>;
  return (
    <ol className="radar-timeline">
      {rows.map((entry) => (
        <li key={entry.updatedAt} className="radar-timeline-row">
          <p className="radar-timeline-day">{formatParisDay(entry.updatedAt)}</p>
          <div className="radar-timeline-lights">
            <LightBadge light={entry.A.light} label={`A ${entry.A.label || lightLabel(entry.A.light)}`} />
            <LightBadge light={entry.B.light} label={`B ${entry.B.label || lightLabel(entry.B.light)}`} />
          </div>
          {entry.coin || entry.regime ? (
            <p className="text-xs text-sys-dim">
              {entry.coin ? entry.coin : ""}
              {entry.coin && entry.regime ? " · " : ""}
              {entry.regime ? `marché ${entry.regime}` : ""}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

export function RadarView() {
  const [state, setState] = useState<RadarState | null>(null);
  const [history, setHistory] = useState<RadarHistoryEntry[]>([]);
  const [live, setLive] = useState<Live>("loading");

  const refresh = useCallback(async () => {
    setLive("loading");
    const result = await loadRadar();
    setState(result.state);
    setHistory(result.history);
    if (result.state) setLive("ok");
    else setLive(result.error === "offline" ? "offline" : "empty");
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial du verdict publié
    void refresh();
  }, [refresh]);

  const stale = state ? isRadarStale(state.updatedAt) : false;
  const failedSources = state ? Object.entries(state.sources).filter(([, status]) => /échec/i.test(status)) : [];

  return (
    <div className="grid gap-4">
      <SystemPanel
        kicker="radar crypto"
        title="Verdicts du jour"
        action={
          <Button variant="outline" className="h-11" onClick={() => void refresh()} disabled={live === "loading"}>
            Actualiser
          </Button>
        }
      >
        {state ? (
          <p className="text-sm text-sys-dim">
            Mis à jour le {formatParisStamp(state.updatedAt)}
            <span className="ml-1 text-[11px] opacity-80">(heure de Paris)</span>
          </p>
        ) : (
          <p className="text-sm text-sys-dim">
            {live === "loading"
              ? "Chargement du radar…"
              : live === "offline"
                ? "Hors ligne, et aucun verdict n'est encore en cache. Réessaie quand la connexion revient."
                : "Le radar n'a pas encore publié de verdict. Reviens un peu plus tard."}
          </p>
        )}
        {stale ? (
          <p className="mt-2 text-sm text-amber-100">Dernière mise à jour il y a plus de 36 h — le verdict peut être dépassé.</p>
        ) : null}
        <p className="mt-3 text-[11px] leading-5 text-sys-dim">Papier — pas un conseil financier</p>
      </SystemPanel>

      {state ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <SideCard kicker="verdict A" side={state.A} plan />
            <SideCard kicker="verdict B" side={state.B} />
          </div>

          {state.trade ? <RadarTrades trade={state.trade} /> : null}

          <SystemPanel kicker="marché" title="Aperçu du jour">
            <MarketStrip state={state} />
          </SystemPanel>

          {state.vetoes.length > 0 ? (
            <SystemPanel kicker="vetos actifs" title="Ce qui bloque le vert" tone="danger">
              <ul className="grid gap-2">
                {state.vetoes.map((veto) => (
                  <li key={veto} className="text-sm leading-6">
                    {veto}
                  </li>
                ))}
              </ul>
            </SystemPanel>
          ) : null}

          {Object.keys(state.sources).length > 0 ? (
            <SystemPanel kicker="sources" title="État des flux">
              <p className="text-sm text-sys-dim">
                {failedSources.length === 0
                  ? `${Object.keys(state.sources).length} sources joignables.`
                  : `${failedSources.length} source(s) en échec sur ${Object.keys(state.sources).length}.`}
              </p>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-sys-dim">Voir le détail des sources</summary>
                <ul className="mt-3 grid gap-1.5">
                  {Object.entries(state.sources).map(([name, status]) => (
                    <li key={name} className="flex flex-wrap justify-between gap-2 text-sm">
                      <span>{name}</span>
                      <span className={`font-mono text-xs ${/échec/i.test(status) ? "text-sys-danger" : "text-sys-dim"}`}>
                        {status}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </SystemPanel>
          ) : null}

          <SystemPanel kicker="historique" title="Feux des 30 derniers jours">
            <HistoryTimeline entries={history.length > 0 ? history : [{
              updatedAt: state.updatedAt,
              A: { light: state.A.light, label: state.A.label },
              B: { light: state.B.light, label: state.B.label },
              coin: state.B.coin,
              btc: state.market.btc,
              eth: state.market.eth,
              fng: state.market.fng,
              regime: state.market.regime,
            }]} />
          </SystemPanel>
        </>
      ) : null}
    </div>
  );
}
