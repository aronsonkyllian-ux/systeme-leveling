"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useGame } from "@/components/game-provider";
import { SystemPanel } from "@/components/system-panel";
import { formatEUR, formatPercent } from "@/lib/format";
import { formatMonth, formatShortDate, monthOf } from "@/lib/dates";
import { buildReport, monthsWithHistory } from "@/lib/money";

export function RapportView() {
  const game = useGame();
  const months = monthsWithHistory(game.state, game.today);
  const [month, setMonth] = useState(game.reportMonth ?? months[0] ?? monthOf(game.today));
  const report = buildReport(game.state, month, game.today);
  const { snapshot } = report;

  return (
    <div className="grid gap-4">
      <SystemPanel kicker="rapport mensuel" title={formatMonth(month)}>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {months.map((item) => (
            <Button key={item} variant={item === month ? "default" : "outline"} className="h-11 shrink-0" onClick={() => setMonth(item)}>
              {formatMonth(item)}
            </Button>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Figure label="Revenus" value={formatEUR(snapshot.income)} hint={snapshot.salaryMissing ? "Salaire non saisi" : "Vinted exclu : business à part"} />
          <Figure label="Reste" value={formatEUR(snapshot.remaining)} hint="Après charges, dépenses, épargne et ETH" />
          <Figure label="Dépenses évitables" value={formatEUR(snapshot.uselessTotal)} hint="Marquées inutiles" />
          <Figure label="Taux d'épargne" value={report.savingsRate == null ? "—" : formatPercent(report.savingsRate)} hint={`Épargne ${formatEUR(snapshot.savingsTotal)} · ETH ${formatEUR(snapshot.cryptoTotal)}`} />
        </div>
      </SystemPanel>

      <SystemPanel kicker="par catégorie" title="Où part l'argent">
        {snapshot.byCategory.length === 0 ? <p className="text-sm text-sys-dim">Pas encore de mouvement ce mois.</p> : null}
        {snapshot.byCategory.map((row) => (
          <div key={row.category} className="sys-row">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{row.category}</p>
              <p className="text-xs text-sys-dim">Fixe {formatEUR(row.fixed)} · variable {formatEUR(row.variable)}</p>
            </div>
            <p className="font-mono">{formatEUR(row.total)}</p>
          </div>
        ))}
      </SystemPanel>

      <SystemPanel kicker="ce qui pouvait attendre" title="Dépenses inutiles">
        {snapshot.useless.length === 0 ? (
          <p className="text-sm text-sys-dim">Rien n&apos;est marqué inutile. Classe tes dépenses pour que le Système puisse les voir.</p>
        ) : (
          snapshot.useless.map((item) => (
            <div key={item.id} className="sys-row">
              <div className="min-w-0 flex-1">
                <p>{item.note || item.category}</p>
                <p className="text-xs text-sys-dim">{formatShortDate(item.date)} · {item.category}</p>
              </div>
              <p className="font-mono">{formatEUR(item.amount)}</p>
            </div>
          ))
        )}
      </SystemPanel>

      {report.recurring.length > 0 ? (
        <SystemPanel kicker="répétitions" title="Petits achats qui reviennent">
          {report.recurring.map((item) => (
            <div key={item.label} className="sys-row">
              <p className="min-w-0 flex-1">{item.label}</p>
              <p className="text-right text-sm">{item.count} fois · {formatEUR(item.total)}</p>
            </div>
          ))}
        </SystemPanel>
      ) : null}

      <SystemPanel kicker="conseils du système" title="Pour le mois qui vient" tone="gold">
        <div className="grid gap-3">
          {report.tips.map((tip) => (
            <div key={tip.title}>
              <p className="font-medium">{tip.title}</p>
              <p className="text-sm leading-6 text-sys-dim">{tip.detail}</p>
            </div>
          ))}
        </div>
      </SystemPanel>
    </div>
  );
}

function Figure({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="sys-stat">
      <p className="sys-kicker">{label}</p>
      <p className="mt-1 font-mono text-2xl">{value}</p>
      <p className="text-xs text-sys-dim">{hint}</p>
    </div>
  );
}
