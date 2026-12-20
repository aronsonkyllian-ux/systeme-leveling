"use client";

import { useState } from "react";
import { ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { CategoryIcon, Empty, Field, MonthNav, Segmented, Stat, colorAt, euro, parseEuro } from "@/components/kit";
import { parseSignedEuro } from "@/components/account-cards";
import { Donut } from "@/components/charts";
import { formatMonth, formatShortDate, monthOf, nowStamp, uid } from "@/lib/dates";
import {
  activeCategories,
  alive,
  categoryFor,
  categorySpend,
  fixedApplies,
  monthTotals,
  softDeleteById,
  upsertById,
} from "@/lib/finance";
import { WIFE_FIXED_ID } from "@/lib/seed-wife-into-fixed";
import type { FixedExpense, FixedKind } from "@/lib/types";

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

  const activeFixed = alive(app.state.fixedExpenses).filter((item) => fixedApplies(item, month));
  const deductions = activeFixed.filter((item) => item.amount < 0).reduce((acc, item) => acc + item.amount, 0);
  const remaining = totals.income - totals.fixedTotal - totals.variable;
  const hasIncome = totals.income > 0;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <h1 className="text-xl font-bold tracking-tight text-[#f8fafc]">Budget</h1>
        <MonthNav month={month} onChange={setMonth} />
      </div>

      {/* 1. Chiffres clés nets flottants sur fond noir OLED */}
      <section className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-white/[0.06] pb-5 sm:grid-cols-4">
        <Stat
          label="Rentrées"
          value={euro(totals.income, 0)}
          sub={
            !hasIncome && app.state.settings.salaryFromMonth && month < app.state.settings.salaryFromMonth
              ? "dès janvier"
              : "paye mensuelle"
          }
          tone="in"
        />
        <Stat
          label="Charges nettes"
          value={euro(totals.fixedTotal, 0)}
          sub={deductions < 0 ? "dont " + euro(deductions, 0) + " femme" : "fixes & abos"}
          tone="out"
        />
        <Stat label="Dépenses" value={euro(totals.variable, 0)} sub="variables du mois" tone="out" />
        <Stat
          label="Reste"
          value={hasIncome ? euro(remaining, 0) : "—"}
          sub={hasIncome ? "après fixes & dépenses" : "dès janvier"}
          tone={hasIncome ? (remaining >= 0 ? "save" : "out") : undefined}
        />
      </section>

      {/* 2. Donut de répartition */}
      <section className="surface-soft p-4">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <div>
            <p className="kicker">Répartition</p>
            <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#f8fafc]">Où part ton argent</h2>
          </div>
          <span className="text-xs text-[#8b95a7] tabular-nums">{formatMonth(month)}</span>
        </div>
        {spend.length === 0 ? (
          <Empty>Aucune dépense ce mois-ci.</Empty>
        ) : (
          <div className="grid items-center gap-4 sm:grid-cols-2">
            <Donut
              slices={spend.map((row) => ({ label: row.category, value: row.total, color: colorOf(row.category) }))}
              center={euro(totals.spending, 0)}
              sub="total net"
            />
            <ul className="hairline-list text-sm">
              {spend.slice(0, 7).map((row) => (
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

      {/* 3. Dépenses variables du mois */}
      <ExpensesSection month={month} colorOf={colorOf} />

      {/* 4. Charges fixes & abonnements (accordéon repliable) */}
      <FixedAccordion month={month} totalNet={totals.fixedTotal} />
    </>
  );
}

function ExpensesSection({ month, colorOf }: { month: string; colorOf: (name: string) => string }) {
  const app = useFinance();
  const list = alive(app.state.expenses)
    .filter((item) => monthOf(item.date) === month)
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <p className="kicker">Dépenses du mois</p>
          <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#f8fafc]">
            {list.length ? list.length + " dépense" + (list.length > 1 ? "s" : "") : "Variables"}
          </h2>
        </div>
        <button type="button" className="pill-btn" onClick={() => app.setQuickAdd(true)}>
          <Plus className="size-3.5" /> Ajouter
        </button>
      </div>
      {list.length === 0 ? (
        <Empty>Aucune dépense variable notée pour ce mois.</Empty>
      ) : (
        <ul className="hairline-list">
          {list.map((expense) => {
            const category = categoryFor(app.state, expense.category);
            return (
              <li key={expense.id} className="flex items-center gap-3 py-3">
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-full"
                  style={{ background: colorOf(expense.category) + "18", color: colorOf(expense.category) }}
                >
                  <CategoryIcon icon={category?.icon ?? "autre"} className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#f8fafc]">{expense.note.trim() || expense.category}</p>
                  <p className="text-xs text-[#8b95a7]">
                    {expense.category} · {formatShortDate(expense.date)}
                  </p>
                </div>
                <span className="text-sm font-semibold text-rose-300 tabular-nums">−{euro(expense.amount)}</span>
                <button
                  type="button"
                  className="ghost-btn px-2 py-1.5"
                  aria-label="Supprimer cette dépense"
                  onClick={() =>
                    app.update(
                      (state) => ({ ...state, expenses: softDeleteById(state.expenses, expense.id, nowStamp()) }),
                      "Dépense supprimée",
                    )
                  }
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function FixedAccordion({ month, totalNet }: { month: string; totalNet: number }) {
  const app = useFinance();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<FixedExpense | "new" | null>(null);

  const list = alive(app.state.fixedExpenses)
    .filter((item) => fixedApplies(item, month))
    .sort((a, b) => {
      if (a.amount < 0 && b.amount >= 0) return 1;
      if (b.amount < 0 && a.amount >= 0) return -1;
      return Math.abs(b.amount) - Math.abs(a.amount) || a.name.localeCompare(b.name, "fr");
    });

  const upcomingWife =
    month < "2027-01"
      ? alive(app.state.fixedExpenses).find((item) => item.id === WIFE_FIXED_ID && item.fromMonth === "2027-01")
      : null;

  return (
    <section className="surface-soft overflow-hidden">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-white/[0.02]"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <div className="min-w-0">
          <p className="kicker">Charges fixes & abonnements</p>
          <p className="mt-0.5 text-sm text-[#8b95a7]">
            {list.length} ligne{list.length > 1 ? "s" : ""} · net {euro(totalNet, 0)}/mois
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-base font-semibold text-[#f8fafc] tabular-nums">{euro(totalNet, 0)}</span>
          <ChevronDown
            className={"size-4 text-[#8b95a7] transition-transform duration-200 " + (open ? "rotate-180" : "")}
          />
        </div>
      </button>

      {open ? (
        <div className="border-t border-white/[0.06] px-4 pt-2 pb-4">
          <div className="mb-2 flex items-center justify-end">
            <button type="button" className="pill-btn" onClick={() => setEditing(editing === "new" ? null : "new")}>
              <Plus className="size-3.5" /> Ajouter
            </button>
          </div>

          {editing ? (
            <FixedForm
              month={month}
              initial={editing === "new" ? undefined : editing}
              onDone={() => setEditing(null)}
            />
          ) : null}

          {list.length === 0 ? (
            <Empty>Aucune charge fixe pour ce mois.</Empty>
          ) : (
            <ul className="hairline-list">
              {list.map((item) => {
                const isDeduction = item.amount < 0;
                const meta = isDeduction
                  ? "Déduction mensuelle"
                  : item.category + (item.kind === "abonnement" ? " · Abo" : "") + (item.debitDay ? " · le " + item.debitDay : "");
                return (
                  <li key={item.id} className="flex items-center gap-2.5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className={"truncate text-sm font-medium " + (isDeduction ? "text-emerald-300" : "text-[#f8fafc]")}>
                        {item.name}
                      </p>
                      <p className="text-xs text-[#8b95a7]">{meta}</p>
                    </div>
                    <span
                      className={"text-sm font-semibold tabular-nums " + (isDeduction ? "text-emerald-300" : "text-[#f8fafc]")}
                    >
                      {isDeduction ? "−" + euro(Math.abs(item.amount), 0) : euro(item.amount, 0)}
                    </span>
                    <button
                      type="button"
                      className="ghost-btn px-2 py-1"
                      aria-label={"Modifier " + item.name}
                      onClick={() => setEditing(item)}
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      className="ghost-btn px-2 py-1"
                      aria-label={"Supprimer " + item.name}
                      onClick={() =>
                        app.update(
                          (state) => ({ ...state, fixedExpenses: softDeleteById(state.fixedExpenses, item.id, nowStamp()) }),
                          "Charge supprimée",
                        )
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                );
              })}
              {upcomingWife ? (
                <li className="flex items-center gap-2.5 py-2.5 opacity-75">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-emerald-300">{upcomingWife.name}</p>
                    <p className="text-xs text-[#8b95a7]">Déduction · dès janvier (1 499 € net/mois)</p>
                  </div>
                  <span className="text-sm font-semibold text-emerald-300 tabular-nums">
                    −{euro(Math.abs(upcomingWife.amount), 0)}
                  </span>
                </li>
              ) : null}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}

function FixedForm({
  month,
  initial,
  onDone,
}: {
  month: string;
  initial?: FixedExpense;
  onDone: () => void;
}) {
  const app = useFinance();
  const categories = activeCategories(app.state);
  const [name, setName] = useState(initial?.name ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount).replace(".", ",") : "");
  const [category, setCategory] = useState(initial?.category ?? categories[0]?.name ?? "Logement");
  const [type, setType] = useState<FixedKind>(initial?.kind ?? "fixe");
  const [debitDay, setDebitDay] = useState(initial?.debitDay ? String(initial.debitDay) : "");
  const [error, setError] = useState("");

  function submit() {
    const clean = name.trim();
    const parsed = parseSignedEuro(amount) ?? parseEuro(amount);
    if (!clean) return setError("Indique un nom.");
    if (parsed == null || parsed === 0) return setError("Montant invalide.");
    const day = debitDay.trim() ? Number(debitDay) : null;
    if (day != null && (!Number.isInteger(day) || day < 1 || day > 31)) return setError("Jour entre 1 et 31.");
    const now = nowStamp();
    const record: FixedExpense = {
      id: initial?.id ?? "fixe-" + uid(),
      name: clean,
      amount: parsed,
      category,
      kind: type,
      debitDay: day,
      fromMonth: initial?.fromMonth ?? month,
      untilMonth: initial?.untilMonth ?? null,
      updatedAt: now,
      deletedAt: null,
    };
    app.update(
      (state) => ({ ...state, fixedExpenses: upsertById(state.fixedExpenses, record) }),
      initial ? "Modifié" : "Ajouté",
      record.name,
    );
    onDone();
  }

  return (
    <div className="mb-3 grid gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nom">
          <input className="glass-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Loyer, Netflix…" />
        </Field>
        <Field label="Montant / mois (€)" hint="Négatif pour une déduction (ex. -700)">
          <input className="glass-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Catégorie">
          <select className="glass-input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((item) => (
              <option key={item.id} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Jour de prélèvement" hint="Facultatif">
          <input className="glass-input" inputMode="numeric" value={debitDay} onChange={(e) => setDebitDay(e.target.value)} placeholder="1" />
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
      {error ? <p className="text-xs text-rose-300">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="add-btn" onClick={submit}>
          Enregistrer
        </button>
        <button type="button" className="ghost-btn" onClick={onDone}>
          Annuler
        </button>
      </div>
    </div>
  );
}
