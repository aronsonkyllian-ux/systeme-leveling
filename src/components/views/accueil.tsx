"use client";

import { Plus } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { CategoryIcon, Empty, Glass, colorAt, euro } from "@/components/kit";
import { BalanceCard } from "@/components/account-cards";
import { BalanceChart } from "@/components/balance-chart";
import { formatMonth, formatShortDate, monthOf, shiftMonth } from "@/lib/dates";
import {
  activeCategories,
  activeIncomes,
  alive,
  balanceTimeline,
  categoryFor,
  fixedApplies,
  goalSpentSinceBalance,
  greenGoal,
  salaryFor,
} from "@/lib/finance";

function monthName(month: string): string {
  return formatMonth(month).split(" ")[0].toLowerCase();
}

export function AccueilView() {
  const app = useFinance();
  const state = app.state;
  const goal = greenGoal(state, app.today);
  const timeline = balanceTimeline(state, app.today);
  const categories = activeCategories(state);
  const recent = alive(state.expenses)
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);

  // Rentrées et charges d'un mois « normal » : le mois prochain si le salaire n'a pas encore commencé.
  const from = state.settings.salaryFromMonth;
  const nextMonth = shiftMonth(monthOf(app.today), 1);
  const refMonth = from && monthOf(app.today) < from ? from : nextMonth;
  const salary = salaryFor(state, refMonth) ?? 0;
  const extras = activeIncomes(state, refMonth);
  const extraTotal = extras.reduce((acc, item) => acc + item.amount, 0);
  const incomeTotal = salary + extraTotal;
  const charges = alive(state.fixedExpenses)
    .filter((item) => fixedApplies(item, refMonth) && !item.id.includes("papa"))
    .reduce((acc, item) => acc + item.amount, 0);

  const over = goal ? goal.spendable < 0 : false;
  const spent = goalSpentSinceBalance(state, app.today);
  const start = goal ? Math.max(goal.spendable + spent, goal.spendable, 1) : 1;
  const ratio = goal ? Math.max(0, Math.min(1, goal.spendable / start)) : 0;
  const target = goal ? monthName(goal.targetMonth) : "";
  const daysLeft = goal ? Math.max(0, Math.round((Date.parse(goal.targetPay) - Date.parse(app.today)) / 86400000)) : 0;

  return (
    <>
      <section className="glass hero p-5 sm:p-7">
        <p className="kicker">Objectif : vert en {target || "février"}</p>
        {goal ? (
          <>
            {over ? (
              <>
                <p className="mt-1 text-base text-rose-200">Dépassement</p>
                <p className="hero-number tabular-nums text-rose-300">{euro(Math.abs(goal.spendable))}</p>
              </>
            ) : (
              <>
                <p className="mt-1 text-base text-white/80">Tu peux encore dépenser</p>
                <p className="hero-number tabular-nums text-white">{euro(goal.spendable)}</p>
              </>
            )}
            <p className="mt-1 text-base text-white/80">{over ? `pour être dans le vert en ${target}` : `pour être dans le vert en ${target}`}</p>
            <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)} aria-label="Budget restant avant la paye cible">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${ratio * 100}%`,
                  background: over ? "#fb7185" : "linear-gradient(90deg, #22d3ee, #34d399)",
                  boxShadow: "0 0 14px rgba(34, 211, 238, 0.45)",
                }}
              />
            </div>
            <p className="mt-2 text-xs text-white/55">
              {over ? "Budget dépassé" : `${Math.round(ratio * 100)} % du budget de départ (${euro(start, 0)})`}
              {daysLeft > 0 ? ` · encore ${daysLeft} jour${daysLeft > 1 ? "s" : ""} avant la paye du ${formatShortDate(goal.targetPay)}` : ""}
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-white/70">Indique ton solde pour suivre ton objectif.</p>
        )}
      </section>

      {timeline ? (
        <Glass kicker="Jour par jour" title={`Ton solde jusqu'au ${formatShortDate(timeline.targetPay)}`}>
          <BalanceChart timeline={timeline} today={app.today} />
          <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {timeline.points.flatMap((point) =>
              point.events
                .filter((event) => event.label !== "Dépenses")
                .map((event) => (
                  <li key={`${point.date}-${event.label}`} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 text-white/70">
                      <span className={`size-2 shrink-0 rounded-full ${event.amount >= 0 ? "bg-emerald-400" : "bg-rose-400"}`} />
                      <span className="truncate">{formatShortDate(point.date)} · {event.label === "Femme" ? "femme" : event.label.toLowerCase()}</span>
                    </span>
                    <span className={`shrink-0 tabular-nums ${event.amount >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                      {event.amount >= 0 ? "+" : "−"}{euro(Math.abs(event.amount), 0)}
                    </span>
                  </li>
                )),
            )}
          </ul>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/60">
            <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-cyan-300" /> réel</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded border-t-2 border-dashed border-violet-300" /> prévu</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-emerald-400" /> rentrée</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-rose-400" /> prélèvement</span>
          </div>
        </Glass>
      ) : null}

      <BalanceCard />

      <div className="grid grid-cols-2 gap-3">
        <div className="glass p-4">
          <p className="kicker">Rentrées</p>
          <p className="mt-1 text-xl font-semibold text-emerald-300 tabular-nums">{euro(incomeTotal, 0)}</p>
          <p className="text-xs text-white/55">par mois</p>
          <p className="mt-1 text-xs text-white/55">
            Salaire {euro(salary, 0)}
            {extras.map((item) => ` + ${item.name.replace("Participation de ma femme", "femme")} ${euro(item.amount, 0)}`).join("")}
          </p>
        </div>
        <div className="glass p-4">
          <p className="kicker">Charges fixes</p>
          <p className="mt-1 text-xl font-semibold text-rose-300 tabular-nums">{euro(charges, 0)}</p>
          <p className="text-xs text-white/55">par mois</p>
          <p className="mt-1 text-xs text-white/55">prélevées chaque mois</p>
        </div>
      </div>

      <Glass
        kicker="Dernières dépenses"
        title="Ce que tu as noté"
        action={
          <button type="button" className="link-btn inline-flex items-center gap-1" onClick={() => app.setQuickAdd(true)}>
            <Plus className="size-4" /> Ajouter
          </button>
        }
      >
        {recent.length === 0 ? <Empty>Rien pour l&apos;instant. Le bouton + note une dépense en deux gestes.</Empty> : null}
        <ul className="grid gap-1">
          {recent.map((expense) => {
            const category = categoryFor(state, expense.category);
            const index = Math.max(0, categories.findIndex((item) => item.id === category?.id));
            return (
              <li key={expense.id} className="row">
                <CategoryIcon icon={category?.icon ?? "autre"} color={colorAt(index)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{expense.note || expense.category}</p>
                  <p className="text-xs text-white/55">
                    {expense.category} · {formatShortDate(expense.date)}
                  </p>
                </div>
                <span className="text-sm font-medium text-rose-300 tabular-nums">−{euro(expense.amount)}</span>
              </li>
            );
          })}
        </ul>
      </Glass>
    </>
  );
}
