"use client";

import { useState } from "react";
import { Lightbulb, Pencil, Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { Bar, CategoryIcon, Empty, Field, Glass, MonthNav, Segmented, Stat, colorAt, euro, parseEuro } from "@/components/kit";
import { Donut } from "@/components/charts";
import { formatMonth, formatShortDate, monthOf, nowStamp, previousMonth, uid } from "@/lib/dates";
import {
  activeCategories,
  alive,
  bucketSplit,
  buildReport,
  categoryFor,
  categorySpend,
  fixedApplies,
  monthTotals,
  salaryFor,
  softDeleteById,
  upsertById,
} from "@/lib/finance";
import { BUCKET_LABELS, type FixedExpense, type FixedKind } from "@/lib/types";

export function BudgetView() {
  const app = useFinance();
  const [month, setMonth] = useState(monthOf(app.today));
  const totals = monthTotals(app.state, month);
  const spend = categorySpend(app.state, month);
  const categories = activeCategories(app.state);
  const colorOf = (name: string) => {
    const index = categories.findIndex((item) => item.name.toLowerCase() === name.toLowerCase());
    return colorAt(index < 0 ? categories.length : index);
  };

  const afterFixed = totals.income - totals.fixedTotal;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <h1 className="text-xl font-bold tracking-tight text-[#f8fafc]">Budget</h1>
        <MonthNav month={month} onChange={setMonth} />
      </div>

      {/* En-tête chiffré flottant directement sur le fond OLED */}
      <section className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-white/[0.06] pb-5 sm:grid-cols-4">
        <Stat
          label={totals.extraIncome > 0 ? "Rentrées" : "Rentrées"}
          value={euro(totals.income, 0)}
          sub={
            totals.extraIncome > 0
              ? `paye ${euro(totals.salary ?? 0, 0)} + ${euro(totals.extraIncome, 0)}`
              : app.state.settings.salaryFromMonth && month < app.state.settings.salaryFromMonth
                ? "dès janvier"
                : undefined
          }
          tone="in"
        />
        <Stat label="Charges fixes" value={euro(totals.fixedTotal, 0)} sub="fixes & abos" tone="out" />
        <Stat
          label={totals.income > 0 ? "Reste après fixes" : "Dépenses variables"}
          value={euro(totals.income > 0 ? afterFixed : totals.variable, 0)}
          sub={totals.income > 0 ? `variables ${euro(totals.variable, 0)}` : "ce mois-ci"}
          tone={totals.income > 0 ? (afterFixed >= 0 ? "save" : "out") : "out"}
        />
        <Stat label="Mis de côté" value={euro(totals.saved, 0)} sub="versements & projets" tone="save" />
      </section>

      <SalaryCard key={month} month={month} />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface-soft p-4">
          <p className="kicker">Répartition</p>
          <h2 className="mt-0.5 mb-3 text-base font-semibold tracking-tight text-[#f8fafc]">Où part ton argent</h2>
          {spend.length === 0 ? (
            <Empty>Aucune dépense ce mois-ci.</Empty>
          ) : (
            <div className="grid items-center gap-4 sm:grid-cols-2">
              <Donut
                slices={spend.map((row) => ({ label: row.category, value: row.total, color: colorOf(row.category) }))}
                center={euro(totals.spending, 0)}
                sub="dépensés"
              />
              <ul className="hairline-list text-sm">
                {spend.slice(0, 8).map((row) => (
                  <li key={row.category} className="flex items-center gap-2.5 py-1.5">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: colorOf(row.category) }} />
                    <span className="min-w-0 flex-1 truncate text-[#f8fafc]">{row.category}</span>
                    <span className="tabular-nums text-[#8b95a7]">{euro(row.total, 0)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <SplitCard month={month} />
      </div>

      <CapsCard month={month} colorOf={colorOf} />
      <ExpensesCard month={month} colorOf={colorOf} />
      <FixedCard month={month} kind="fixe" />
      <FixedCard month={month} kind="abonnement" />
      <ReportCard month={month} />
    </>
  );
}

function totalsSalary(app: { state: Parameters<typeof salaryFor>[0] }, month: string): number | null {
  return salaryFor(app.state, month);
}

function SalaryCard({ month }: { month: string }) {
  const app = useFinance();
  const current = app.state.salaries.find((item) => item.month === month && !item.deletedAt);
  const last = app.state.salaries.find((item) => item.month === previousMonth(month) && !item.deletedAt);
  const [value, setValue] = useState(current ? String(current.amount).replace(".", ",") : "");
  const [error, setError] = useState("");

  function save(amount: number | null) {
    const now = nowStamp();
    app.update(
      (state) => ({
        ...state,
        salaries: amount == null
          ? softDeleteById(state.salaries, month, now)
          : upsertById(state.salaries, { id: month, month, amount, updatedAt: now, deletedAt: null }),
      }),
      amount == null ? "Paye retirée" : `Paye de ${formatMonth(month)} : ${euro(amount)}`,
    );
  }

  const from = app.state.settings.salaryFromMonth;
  const usual = app.state.settings.monthlySalary;
  if (from && month < from) {
    return (
      <Glass kicker="Paye" title={`Salaire de ${formatMonth(month)}`}>
        <p className="text-sm leading-6 text-white/70">
          Ton salaire de {formatMonth(month).toLowerCase()} arrive le {app.state.settings.payDay} du mois suivant : il compte dans le mois suivant.
        </p>
      </Glass>
    );
  }
  const usingUsual = !current && totalsSalary(app, month) != null;

  return (
    <Glass kicker="Paye" title={`Ta paye de ${formatMonth(month)}`}>
      {usingUsual ? (
        <p className="mb-2 text-sm text-white/70">Salaire habituel : {euro(usual ?? 0, 0)}, versé vers le {app.state.settings.payDay}. Saisis un montant seulement si ce mois est différent.</p>
      ) : null}
      <form
        key={month}
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const amount = parseEuro(value);
          if (amount == null) {
            setError("Montant invalide.");
            return;
          }
          setError("");
          save(amount);
        }}
      >
        <div className="min-w-40 flex-1">
          <input
            className="glass-input text-lg"
            inputMode="decimal"
            placeholder={last ? `Mois dernier : ${String(last.amount).replace(".", ",")}` : "Ex. 1 800"}
            defaultValue={current ? String(current.amount).replace(".", ",") : ""}
            onChange={(event) => setValue(event.target.value)}
            aria-label="Paye du mois en euros"
          />
        </div>
        <button type="submit" className="add-btn">Enregistrer</button>
        {last && !current ? (
          <button type="button" className="ghost-btn" onClick={() => save(last.amount)}>
            Reprendre {euro(last.amount, 0)}
          </button>
        ) : null}
        {current ? (
          <button type="button" className="ghost-btn" onClick={() => save(null)}>
            Retirer
          </button>
        ) : null}
      </form>
      {error ? <p className="mt-2 text-sm text-rose-300">{error}</p> : null}
    </Glass>
  );
}

function SplitCard({ month }: { month: string }) {
  const app = useFinance();
  const lines = bucketSplit(app.state, month);
  const colors = { besoins: "#60a5fa", envies: "#f472b6", epargne: "#22d3ee" } as const;
  const income = monthTotals(app.state, month).income;
  return (
    <Glass kicker="Règle 50/30/20" title="Besoins, envies, épargne">
      {income <= 0 ? <Empty>Pas de rentrée ce mois-ci : la comparaison 50/30/20 commence avec le salaire de janvier.</Empty> : null}
      <div className="grid gap-4">
        {lines.map((line) => {
          const over = line.bucket === "epargne" ? false : line.actual > line.target && line.target > 0;
          const under = line.bucket === "epargne" && line.actual < line.target;
          return (
            <div key={line.bucket}>
              <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">
                  {BUCKET_LABELS[line.bucket]} <span className="text-white/50">· {Math.round(line.targetShare * 100)} % visés</span>
                </span>
                <span className={`tabular-nums ${over ? "text-rose-300" : under ? "text-amber-200" : "text-white/80"}`}>
                  {line.share == null ? euro(line.actual, 0) : `${Math.round(line.share * 100)} %`}
                </span>
              </div>
              <Bar value={line.actual} max={line.target} color={colors[line.bucket]} over={over} label={BUCKET_LABELS[line.bucket]} />
              <p className="mt-1 text-xs text-white/50">
                {euro(line.actual, 0)} sur {euro(line.target, 0)} conseillés
              </p>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-white/50">Le groupe de chaque catégorie se change dans Réglages.</p>
    </Glass>
  );
}

function CapsCard({ month, colorOf }: { month: string; colorOf: (name: string) => string }) {
  const app = useFinance();
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const spend = categorySpend(app.state, month);
  const categories = activeCategories(app.state);

  function saveCap(id: string) {
    const amount = value.trim() ? parseEuro(value) : null;
    const now = nowStamp();
    app.update((state) => ({
      ...state,
      categories: state.categories.map((item) => (item.id === id ? { ...item, cap: amount && amount > 0 ? amount : null, updatedAt: now } : item)),
    }), "Plafond enregistré");
    setEditing(null);
  }

  return (
    <Glass kicker="Par catégorie" title="Dépenses variables et plafonds">
      <ul className="grid gap-3">
        {categories.map((category) => {
          const variable = spend.find((row) => row.category.toLowerCase() === category.name.toLowerCase())?.variable ?? 0;
          if (variable === 0 && category.cap == null && editing !== category.id) return null;
          const over = category.cap != null && variable > category.cap;
          return (
            <li key={category.id}>
              <div className="flex items-center gap-3">
                <CategoryIcon icon={category.icon} color={colorOf(category.name)} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{category.name}</span>
                    <span className={`shrink-0 tabular-nums ${over ? "text-rose-300" : "text-white/75"}`}>
                      {euro(variable, 0)}
                      {category.cap != null ? ` / ${euro(category.cap, 0)}` : ""}
                    </span>
                  </div>
                  {category.cap != null ? (
                    <Bar value={variable} max={category.cap} color={colorOf(category.name)} over={over} label={`Plafond ${category.name}`} />
                  ) : (
                    <p className="text-xs text-white/45">Pas de plafond</p>
                  )}
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Modifier le plafond ${category.name}`}
                  onClick={() => {
                    setEditing(category.id);
                    setValue(category.cap != null ? String(category.cap).replace(".", ",") : "");
                  }}
                >
                  <Pencil />
                </button>
              </div>
              {editing === category.id ? (
                <form
                  className="mt-2 flex gap-2 pl-12"
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveCap(category.id);
                  }}
                >
                  <input autoFocus className="glass-input" inputMode="decimal" placeholder="Plafond mensuel (vide = aucun)" value={value} onChange={(event) => setValue(event.target.value)} />
                  <button type="submit" className="add-btn">OK</button>
                  <button type="button" className="ghost-btn" onClick={() => setEditing(null)}>Annuler</button>
                </form>
              ) : null}
            </li>
          );
        })}
      </ul>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm text-white/60">Fixer un plafond sur une autre catégorie</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          {categories
            .filter((category) => category.cap == null)
            .map((category) => (
              <button
                key={category.id}
                type="button"
                className="chip"
                onClick={() => {
                  setEditing(category.id);
                  setValue("");
                }}
              >
                {category.name}
              </button>
            ))}
        </div>
      </details>
    </Glass>
  );
}

function ExpensesCard({ month, colorOf }: { month: string; colorOf: (name: string) => string }) {
  const app = useFinance();
  const [showAll, setShowAll] = useState(false);
  const list = alive(app.state.expenses)
    .filter((item) => monthOf(item.date) === month)
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
  const shown = showAll ? list : list.slice(0, 8);

  return (
    <Glass
      kicker="Dépenses du mois"
      title={`${list.length} dépense${list.length > 1 ? "s" : ""}`}
      action={<button type="button" className="add-btn" onClick={() => app.setQuickAdd(true)}>+ Ajouter</button>}
    >
      {list.length === 0 ? <Empty>Aucune dépense notée pour ce mois.</Empty> : null}
      <ul className="grid gap-1">
        {shown.map((expense) => {
          const category = categoryFor(app.state, expense.category);
          const avoidable = expense.useful === "inutile";
          return (
            <li key={expense.id} className="row">
              <CategoryIcon icon={category?.icon ?? "autre"} color={colorOf(expense.category)} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{expense.note || expense.category}</p>
                <p className="text-xs text-white/55">
                  {expense.category} · {formatShortDate(expense.date)}
                  {avoidable ? " · évitable" : ""}
                </p>
              </div>
              <span className="text-sm font-medium text-rose-300 tabular-nums">−{euro(expense.amount)}</span>
              <button
                type="button"
                className={`chip !px-2 !py-1 text-[11px] ${avoidable ? "chip-on" : ""}`}
                aria-pressed={avoidable}
                title="Marquer comme évitable"
                onClick={() =>
                  app.update((state) => ({
                    ...state,
                    expenses: upsertById(state.expenses, { ...expense, useful: avoidable ? "neutre" : "inutile", updatedAt: nowStamp() }),
                  }))
                }
              >
                Évitable
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="Supprimer la dépense"
                onClick={() => app.update((state) => ({ ...state, expenses: softDeleteById(state.expenses, expense.id, nowStamp()) }), "Dépense supprimée")}
              >
                <Trash2 />
              </button>
            </li>
          );
        })}
      </ul>
      {list.length > 8 ? (
        <button type="button" className="link-btn mt-2" onClick={() => setShowAll((value) => !value)}>
          {showAll ? "Réduire" : `Voir les ${list.length} dépenses`}
        </button>
      ) : null}
    </Glass>
  );
}

function FixedCard({ month, kind }: { month: string; kind: FixedKind }) {
  const app = useFinance();
  const [editing, setEditing] = useState<FixedExpense | "new" | null>(null);
  const list = alive(app.state.fixedExpenses)
    .filter((item) => item.kind === kind && fixedApplies(item, month))
    .sort((a, b) => b.amount - a.amount);
  const total = list.reduce((sum, item) => sum + item.amount, 0);
  const subs = kind === "abonnement";
  const day = month === monthOf(app.today) ? Number(app.today.slice(8, 10)) : null;

  return (
    <Glass
      kicker={subs ? "Abonnements" : "Charges fixes"}
      title={subs ? `${euro(total)} par mois · ${euro(total * 12, 0)} par an` : `${euro(total)} par mois`}
      action={
        <button type="button" className="add-btn" onClick={() => setEditing("new")}>
          + Ajouter
        </button>
      }
    >
      {editing ? <FixedForm kind={kind} month={month} initial={editing === "new" ? null : editing} onDone={() => setEditing(null)} /> : null}
      {list.length === 0 && !editing ? (
        <Empty>{subs ? "Aucun abonnement. Ajoute Netflix, Spotify, ton forfait…" : "Aucune charge fixe. Ajoute loyer, assurance, crédit…"}</Empty>
      ) : null}
      <ul className="grid gap-1">
        {list.map((item) => {
          const debited = day != null && item.debitDay != null && item.debitDay <= day;
          return (
            <li key={item.id} className="row">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{item.name}</p>
                <p className="text-xs text-white/55">
                  {item.category}
                  {item.debitDay ? ` · le ${item.debitDay}` : ""}
                  {day != null ? (debited ? " · prélevé" : " · à venir") : ""}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-medium tabular-nums">{euro(item.amount)}</p>
                {subs ? <p className="text-xs text-white/50 tabular-nums">{euro(item.amount * 12, 0)} par an</p> : null}
              </div>
              <button type="button" className="icon-btn" aria-label={`Modifier ${item.name}`} onClick={() => setEditing(item)}>
                <Pencil />
              </button>
            </li>
          );
        })}
      </ul>
    </Glass>
  );
}

function FixedForm({ kind, month, initial, onDone }: { kind: FixedKind; month: string; initial: FixedExpense | null; onDone: () => void }) {
  const app = useFinance();
  const categories = activeCategories(app.state);
  const [name, setName] = useState(initial?.name ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount).replace(".", ",") : "");
  const [category, setCategory] = useState(initial?.category ?? (kind === "abonnement" ? "Abonnements" : "Logement"));
  const [type, setType] = useState<FixedKind>(initial?.kind ?? kind);
  const [debitDay, setDebitDay] = useState(initial?.debitDay ? String(initial.debitDay) : "");
  const [error, setError] = useState("");

  function submit() {
    const value = parseEuro(amount);
    if (!name.trim() || value == null || value <= 0) {
      setError("Indique un nom et un montant.");
      return;
    }
    const day = debitDay.trim() ? Math.min(31, Math.max(1, Math.round(Number(debitDay)))) : null;
    const now = nowStamp();
    const record: FixedExpense = {
      id: initial?.id ?? uid(),
      name: name.trim(),
      amount: value,
      category,
      kind: type,
      debitDay: day && Number.isFinite(day) ? day : null,
      fromMonth: initial?.fromMonth ?? month,
      untilMonth: initial?.untilMonth ?? null,
      updatedAt: now,
      deletedAt: null,
    };
    app.update((state) => ({ ...state, fixedExpenses: upsertById(state.fixedExpenses, record) }), initial ? "Modifié" : "Ajouté", record.name);
    onDone();
  }

  return (
    <div className="glass-soft mb-3 grid gap-3 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nom">
          <input className="glass-input" value={name} onChange={(event) => setName(event.target.value)} placeholder={kind === "abonnement" ? "Netflix" : "Loyer"} />
        </Field>
        <Field label="Montant par mois (€)">
          <input className="glass-input" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label="Catégorie">
          <select className="glass-input" value={category} onChange={(event) => setCategory(event.target.value)}>
            {categories.map((item) => (
              <option key={item.id} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Jour de prélèvement" hint="Facultatif">
          <input className="glass-input" inputMode="numeric" value={debitDay} onChange={(event) => setDebitDay(event.target.value)} placeholder="5" />
        </Field>
      </div>
      <Segmented
        label="Type"
        value={type}
        onChange={setType}
        options={[
          { value: "fixe", label: "Charge fixe" },
          { value: "abonnement", label: "Abonnement" },
        ]}
      />
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="add-btn" onClick={submit}>
          Enregistrer
        </button>
        <button type="button" className="ghost-btn" onClick={onDone}>
          Annuler
        </button>
        {initial ? (
          <>
            <button
              type="button"
              className="ghost-btn"
              title="Garde l'historique des mois précédents"
              onClick={() => {
                const now = nowStamp();
                app.update(
                  (state) => ({
                    ...state,
                    fixedExpenses: upsertById(state.fixedExpenses, { ...initial, untilMonth: previousMonth(month), updatedAt: now }),
                  }),
                  "Arrêté",
                  `${initial.name} ne compte plus à partir de ${formatMonth(month)}.`,
                );
                onDone();
              }}
            >
              Arrêter dès ce mois
            </button>
            <button
              type="button"
              className="ghost-btn text-rose-300"
              onClick={() => {
                app.update((state) => ({ ...state, fixedExpenses: softDeleteById(state.fixedExpenses, initial.id, nowStamp()) }), "Supprimé");
                onDone();
              }}
            >
              Supprimer
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

function ReportCard({ month }: { month: string }) {
  const app = useFinance();
  const report = buildReport(app.state, month);
  return (
    <Glass kicker="Bilan" title={`Analyse de ${formatMonth(month)}`}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Reste en fin de mois" value={euro(report.remaining)} tone={report.remaining < 0 ? "out" : "in"} />
        <Stat label="Taux d'épargne" value={report.savingsRate == null ? "—" : `${Math.round(report.savingsRate * 100)} %`} tone="save" />
        <Stat label="Évitable" value={euro(report.uselessTotal)} tone="out" />
        <Stat label="Abonnements par an" value={euro(report.yearlySubscriptions, 0)} />
      </div>
      {report.useless.length > 0 ? (
        <div className="mt-4">
          <p className="text-sm font-medium">Dépenses évitables</p>
          <ul className="mt-1 grid gap-1 text-sm text-white/75">
            {report.useless.slice(0, 5).map((item) => (
              <li key={item.id} className="flex justify-between gap-2">
                <span className="truncate">{item.note || item.category} · {formatShortDate(item.date)}</span>
                <span className="tabular-nums">{euro(item.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {report.recurring.length > 0 ? (
        <div className="mt-4">
          <p className="text-sm font-medium">Petits achats répétés</p>
          <ul className="mt-1 grid gap-1 text-sm text-white/75">
            {report.recurring.map((item) => (
              <li key={item.label} className="flex justify-between gap-2">
                <span className="truncate">{item.label} · {item.count} fois</span>
                <span className="tabular-nums">{euro(item.total)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <ul className="mt-4 grid gap-2">
        {report.tips.map((tip) => (
          <li key={tip.title} className="glass-soft flex gap-3 p-3">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-200" />
            <div>
              <p className="text-sm font-medium">{tip.title}</p>
              <p className="text-sm leading-6 text-white/70">{tip.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-white/50">Versements et projets comptent comme de l&apos;épargne, jamais comme des dépenses évitables.</p>
    </Glass>
  );
}
