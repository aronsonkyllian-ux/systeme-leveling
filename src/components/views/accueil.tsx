"use client";

import { useState } from "react";
import { ChevronRight, Pencil, Plus } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { parseSignedEuro } from "@/components/account-cards";
import { BalanceChart } from "@/components/balance-chart";
import { CategoryIcon, Empty, Field, colorAt, euro } from "@/components/kit";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatMonth, formatShortDate, nowStamp } from "@/lib/dates";
import {
  activeCategories,
  alive,
  balanceTimeline,
  categoryFor,
  currentBalance,
  goalSpentSinceBalance,
  greenGoal,
} from "@/lib/finance";

function monthName(month: string): string {
  return formatMonth(month).split(" ")[0].toLowerCase();
}

function cleanEuro(value: number): string {
  const whole = Math.abs(value - Math.round(value)) < 0.005;
  return euro(value, whole ? 0 : 2);
}

export function AccueilView() {
  const app = useFinance();
  const state = app.state;
  const goal = greenGoal(state, app.today);
  const timeline = balanceTimeline(state, app.today);
  const live = currentBalance(state, app.today);
  const balance = state.balance ?? null;
  const categories = activeCategories(state);
  const recent = alive(state.expenses)
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);

  const [balOpen, setBalOpen] = useState(false);
  const [balAmount, setBalAmount] = useState("");
  const [balDate, setBalDate] = useState(app.today);
  const [balError, setBalError] = useState("");

  function openBalanceSheet() {
    setBalAmount(balance ? String(balance.amount).replace(".", ",") : "");
    setBalDate(app.today);
    setBalError("");
    setBalOpen(true);
  }

  function saveBalance(event: React.FormEvent) {
    event.preventDefault();
    const value = parseSignedEuro(balAmount);
    if (value == null) {
      setBalError("Montant invalide.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(balDate)) {
      setBalError("Date invalide.");
      return;
    }
    app.update(
      (s) => ({ ...s, balance: { amount: value, date: balDate, updatedAt: nowStamp() } }),
      "Solde mis à jour",
      cleanEuro(value),
    );
    setBalOpen(false);
  }

  const over = goal ? goal.spendable < 0 : false;
  const spent = goalSpentSinceBalance(state, app.today);
  const start = goal ? Math.max(goal.spendable + spent, goal.spendable, 1) : 1;
  const ratio = goal ? Math.max(0, Math.min(1, goal.spendable / start)) : 0;
  const target = goal ? monthName(goal.targetMonth) : "février";
  const daysLeft = goal ? Math.max(0, Math.round((Date.parse(goal.targetPay) - Date.parse(app.today)) / 86400000)) : 0;

  const upcomingEvents = timeline
    ? timeline.points.flatMap((point) =>
        point.events
          .filter((event) => event.label !== "Dépenses")
          .map((event) => ({
            key: `${point.date}-${event.label}`,
            date: point.date,
            label: event.label === "Femme" ? "Participation femme" : event.label === "Papa" ? "Remboursement papa" : event.label,
            amount: event.amount,
          })),
      )
    : [];

  return (
    <>
      {/* Hero flottant directement sur le fond noir OLED */}
      <section className="pt-2">
        <p className="kicker text-cyan-300/80">Objectif {target}</p>
        {goal ? (
          <>
            <p className={`hero-number mt-1.5 tabular-nums ${over ? "text-rose-300" : "text-[#f8fafc]"}`}>
              {over ? `−${cleanEuro(Math.abs(goal.spendable))}` : cleanEuro(goal.spendable)}
            </p>
            <div
              className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(ratio * 100)}
              aria-label="Budget restant avant la paye cible"
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${ratio * 100}%`,
                  background: over ? "#fb7185" : "linear-gradient(90deg, #22d3ee, #34d399)",
                  boxShadow: over ? "0 0 12px rgba(251, 113, 133, 0.5)" : "0 0 14px rgba(52, 211, 153, 0.45)",
                }}
              />
            </div>
            <p className="mt-2.5 text-xs text-[#8b95a7]">
              {over
                ? "Budget dépassé"
                : daysLeft > 0
                  ? `${daysLeft} jour${daysLeft > 1 ? "s" : ""} avant la paye du ${formatShortDate(goal.targetPay)}`
                  : `Paye du ${formatShortDate(goal.targetPay)}`}
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-[#8b95a7]">Indique ton solde pour suivre ton objectif.</p>
        )}

        {/* Pilule cliquable Solde actuel */}
        <div className="mt-4">
          <button type="button" className="pill-btn" onClick={openBalanceSheet}>
            <span className="text-[#8b95a7]">Solde actuel</span>
            <span className="text-white/25">·</span>
            <span className={`tabular-nums ${live && live.current < 0 ? "text-rose-300" : "text-emerald-300"}`}>
              {live ? cleanEuro(live.current) : "Saisir"}
            </span>
            {live ? <ChevronRight className="size-3.5 text-[#8b95a7]" /> : <Pencil className="size-3 text-[#8b95a7]" />}
          </button>
        </div>
      </section>

      {/* Courbe fluide + échéances en liste hairline */}
      {timeline ? (
        <section className="grid gap-4">
          <div className="surface-soft p-4">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-[#f8fafc]">
                Solde jusqu&apos;au {formatShortDate(timeline.targetPay)}
              </h2>
              <span className="text-[11px] text-[#8b95a7]">Projection</span>
            </div>
            <BalanceChart timeline={timeline} today={app.today} />
          </div>

          {upcomingEvents.length > 0 ? (
            <div>
              <p className="kicker mb-1.5">Prochaines échéances</p>
              <ul className="hairline-list">
                {upcomingEvents.map((event) => (
                  <li key={event.key} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`size-2 shrink-0 rounded-full ${event.amount >= 0 ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]" : "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.5)]"}`}
                      />
                      <span className="truncate text-sm text-[#f8fafc]">{event.label}</span>
                      <span className="shrink-0 text-xs text-[#8b95a7]">{formatShortDate(event.date)}</span>
                    </div>
                    <span className={`shrink-0 text-sm font-semibold tabular-nums ${event.amount >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                      {event.amount >= 0 ? "+" : "−"}
                      {euro(Math.abs(event.amount), 0)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Dernières dépenses en liste hairline */}
      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="kicker">Dernières dépenses</p>
          <button type="button" className="pill-btn py-1.5 text-xs text-cyan-300" onClick={() => app.setQuickAdd(true)}>
            <Plus className="size-3.5" /> Dépense
          </button>
        </div>
        {recent.length === 0 ? (
          <Empty>Aucune dépense saisie pour l&apos;instant.</Empty>
        ) : (
          <ul className="hairline-list">
            {recent.map((expense) => {
              const category = categoryFor(state, expense.category);
              const index = Math.max(0, categories.findIndex((item) => item.id === category?.id));
              return (
                <li key={expense.id} className="row">
                  <CategoryIcon icon={category?.icon ?? "autre"} color={colorAt(index)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#f8fafc]">{expense.note || expense.category}</p>
                    <p className="text-xs text-[#8b95a7]">
                      {expense.category} · {formatShortDate(expense.date)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-rose-300 tabular-nums">−{euro(expense.amount)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Tiroir de mise à jour du solde */}
      <Sheet open={balOpen} onOpenChange={setBalOpen}>
        <SheetContent side="bottom" className="sheet-glass pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle className="text-[#f8fafc]">Mettre à jour le solde</SheetTitle>
          </SheetHeader>
          <form className="mt-2 grid gap-4 px-4" onSubmit={saveBalance}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Solde du compte (€)" hint="Peut être négatif, ex. -1783">
                <input
                  className="glass-input text-lg tabular-nums"
                  inputMode="decimal"
                  value={balAmount}
                  onChange={(event) => {
                    setBalAmount(event.target.value);
                    setBalError("");
                  }}
                  placeholder="-1 783"
                />
              </Field>
              <Field label="Date du relevé">
                <input className="glass-input" type="date" value={balDate} onChange={(event) => setBalDate(event.target.value)} />
              </Field>
            </div>
            {balError ? <p className="text-xs text-rose-300">{balError}</p> : null}
            <div className="flex gap-2">
              <button type="submit" className="add-btn flex-1">
                Enregistrer
              </button>
              <button type="button" className="ghost-btn" onClick={() => setBalOpen(false)}>
                Annuler
              </button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
