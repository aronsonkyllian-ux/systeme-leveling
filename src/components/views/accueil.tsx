"use client";

import { ArrowRight, Plus } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { useGo } from "@/components/go-context";
import { Bar, CategoryIcon, Empty, Glass, Stat, colorAt, euro } from "@/components/kit";
import { YearChart } from "@/components/charts";
import { BalanceCard, GreenGoalCard } from "@/components/account-cards";
import { formatShortDate, monthOf } from "@/lib/dates";
import { activeCategories, allProjects, alive, categoryFor, monthTotals, resteAVivre, totalSetAside, yearSeries } from "@/lib/finance";

export function AccueilView() {
  const app = useFinance();
  const go = useGo();
  const reste = resteAVivre(app.state, app.today);
  const totals = monthTotals(app.state, monthOf(app.today));
  const projects = allProjects(app.state, app.today).slice(0, 3);
  const categories = activeCategories(app.state);
  const recent = alive(app.state.expenses)
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);
  const negative = reste.reste < 0;

  return (
    <>
      <section className="glass hero p-5 sm:p-7">
        <p className="kicker">Reste à vivre</p>
        <p className={`hero-number mt-1 tabular-nums ${negative ? "text-rose-300" : "text-white"}`}>{euro(reste.reste)}</p>
        <p className="mt-2 text-sm text-white/70">
          {reste.daysToPay === 0
            ? "Ta paye arrive aujourd'hui."
            : `Encore ${reste.daysToPay} jour${reste.daysToPay > 1 ? "s" : ""} avant la paye du ${formatShortDate(reste.nextPay)}`}
          {reste.perDay != null && !reste.salaryMissing ? ` · environ ${euro(Math.max(0, reste.perDay))} par jour` : ""}
        </p>
        {reste.salaryMissing ? (
          <button type="button" className="add-btn mt-4" onClick={() => go("/budget")}>
            Saisir ma paye du mois <ArrowRight className="size-4" />
          </button>
        ) : null}
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-white/55">{totals.extraIncome > 0 ? "Rentrées" : "Paye"}</dt>
            <dd className="font-medium text-emerald-300 tabular-nums">{euro(reste.income)}</dd>
            {totals.extraIncome > 0 ? (
              <dd className="text-xs text-white/50">paye {euro(totals.salary ?? 0, 0)} + autres {euro(totals.extraIncome, 0)}</dd>
            ) : null}
          </div>
          <div>
            <dt className="text-white/55">Charges fixes</dt>
            <dd className="font-medium text-rose-300 tabular-nums">−{euro(reste.fixedTotal)}</dd>
            {reste.fixedPending > 0 ? <dd className="text-xs text-white/50">dont {euro(reste.fixedPending)} à venir</dd> : null}
          </div>
          <div>
            <dt className="text-white/55">Épargne prévue</dt>
            <dd className="font-medium text-cyan-300 tabular-nums">−{euro(reste.plannedSavings)}</dd>
          </div>
          <div>
            <dt className="text-white/55">Dépenses du mois</dt>
            <dd className="font-medium text-rose-300 tabular-nums">−{euro(reste.variable)}</dd>
          </div>
        </dl>
      </section>

      <BalanceCard />

      <GreenGoalCard />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Épargne du mois" value={euro(totals.saved)} sub="versements et projets" tone="save" />
        <Stat label="Mis de côté (projets)" value={euro(totalSetAside(app.state))} sub="depuis le début" tone="save" />
        <Stat className="col-span-2 sm:col-span-1" label="Dépensé ce mois" value={euro(totals.spending)} sub="fixes et variables" tone="out" />
      </div>

      <Glass kicker="12 derniers mois" title="Ton année">
        <YearChart points={yearSeries(app.state, app.today)} />
      </Glass>

      <div className="grid gap-4 lg:grid-cols-2">
        <Glass
          kicker="Projets"
          title="Où en sont tes projets"
          action={
            <button type="button" className="link-btn" onClick={() => go("/projets")}>
              Tout voir
            </button>
          }
        >
          {projects.length === 0 ? <Empty>Aucun projet.</Empty> : null}
          <div className="grid gap-4">
            {projects.map((item, index) => (
              <div key={item.project.id}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{item.project.name}</span>
                  <span className="shrink-0 text-white/65 tabular-nums">
                    {item.target ? `${euro(item.saved, 0)} / ${euro(item.target, 0)}` : "montant à fixer"}
                  </span>
                </div>
                <Bar value={item.saved} max={item.target ?? 0} color={colorAt(index)} label={item.project.name} />
              </div>
            ))}
          </div>
        </Glass>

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
              const category = categoryFor(app.state, expense.category);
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
      </div>
    </>
  );
}
