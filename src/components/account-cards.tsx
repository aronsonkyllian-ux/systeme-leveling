"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { Empty, Field, Glass, euro } from "@/components/kit";
import { formatMonth, formatShortDate, monthOf, nowStamp, uid } from "@/lib/dates";
import { activeIncomes, alive, currentBalance, greenGoal, softDeleteById, upsertById } from "@/lib/finance";
import type { RecurringIncome } from "@/lib/types";

/** Montant signé : le solde peut être négatif. */
export function parseSignedEuro(input: string): number | null {
  const cleaned = input.trim().replace(/\s/g, "").replace("€", "").replace(",", ".").replace("−", "-");
  if (!cleaned) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100) / 100;
}

function parsePositive(input: string): number | null {
  const value = parseSignedEuro(input);
  return value != null && value > 0 ? value : null;
}

export function BalanceCard() {
  const app = useFinance();
  const balance = app.state.balance ?? null;
  const live = currentBalance(app.state, app.today);
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(app.today);
  const [error, setError] = useState("");

  function startEdit() {
    setAmount(balance ? String(balance.amount).replace(".", ",") : "");
    setDate(app.today);
    setError("");
    setEditing(true);
  }

  function save() {
    const value = parseSignedEuro(amount);
    if (value == null) {
      setError("Montant invalide.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError("Date invalide.");
      return;
    }
    app.update((state) => ({ ...state, balance: { amount: value, date, updatedAt: nowStamp() } }), "Solde enregistré", euro(value));
    setEditing(false);
  }

  return (
    <Glass
      kicker="Compte en banque"
      title="Solde du compte"
      action={
        !editing ? (
          <button type="button" className="ghost-btn" onClick={startEdit}>
            <Pencil className="size-4" /> {balance ? "Mettre à jour" : "Saisir"}
          </button>
        ) : null
      }
    >
      {balance && live ? (
        <div className="glass-soft p-4">
          <p className="text-xs text-white/55">Solde actuel</p>
          <p className={`mt-1 text-3xl font-semibold tabular-nums ${live.current < 0 ? "text-rose-300" : "text-white"}`}>{euro(live.current)}</p>
          <p className="mt-1 text-xs text-white/50">au {formatShortDate(balance.date)} · mis à jour avec tes dépenses</p>
        </div>
      ) : (
        <Empty>Indique le solde actuel de ton compte.</Empty>
      )}

      {editing ? (
        <form
          className="glass-soft mt-3 grid gap-3 p-3"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Solde du compte (€)" hint="Peut être négatif, ex. -1783">
              <input className="glass-input" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="-1 783" />
            </Field>
            <Field label="Date du solde">
              <input className="glass-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </Field>
          </div>
          {error ? <p className="text-sm text-rose-300">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="add-btn">Enregistrer</button>
            <button type="button" className="ghost-btn" onClick={() => setEditing(false)}>Annuler</button>
          </div>
        </form>
      ) : null}
    </Glass>
  );
}

export function IncomesCard() {
  const app = useFinance();
  const month = monthOf(app.today);
  const list = alive(app.state.recurringIncomes ?? []).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const [editing, setEditing] = useState<RecurringIncome | "new" | null>(null);
  const total = activeIncomes(app.state, month).reduce((acc, item) => acc + item.amount, 0);

  return (
    <Glass
      kicker="Chaque mois"
      title="Autres rentrées d'argent"
      action={<button type="button" className="add-btn" onClick={() => setEditing("new")}>+ Ajouter</button>}
    >
      <p className="mb-2 text-sm text-white/65">En plus de ta paye, comptées chaque mois dans le reste à vivre : {euro(total)}.</p>
      {editing ? <IncomeForm initial={editing === "new" ? null : editing} onDone={() => setEditing(null)} /> : null}
      {list.length === 0 && !editing ? <Empty>Aucune autre rentrée.</Empty> : null}
      <ul className="grid gap-1">
        {list.map((item) => (
          <li key={item.id} className="row">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{item.name}</p>
              <p className="text-xs text-white/55">
                {euro(item.amount)} par mois{item.day ? ` · vers le ${item.day}` : ""}
                {item.untilMonth ? ` · jusqu'à ${item.untilMonth}` : ""}
              </p>
            </div>
            <button type="button" className="icon-btn" aria-label={`Modifier ${item.name}`} onClick={() => setEditing(item)}>
              <Pencil />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Supprimer ${item.name}`}
              onClick={() =>
                app.update((state) => ({ ...state, recurringIncomes: softDeleteById(state.recurringIncomes ?? [], item.id, nowStamp()) }), "Supprimé")
              }
            >
              <Trash2 />
            </button>
          </li>
        ))}
      </ul>
    </Glass>
  );
}

function IncomeForm({ initial, onDone }: { initial: RecurringIncome | null; onDone: () => void }) {
  const app = useFinance();
  const month = monthOf(app.today);
  const [name, setName] = useState(initial?.name ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount).replace(".", ",") : "");
  const [day, setDay] = useState(initial?.day ? String(initial.day) : "");
  const [error, setError] = useState("");

  function submit() {
    const value = parsePositive(amount);
    if (!name.trim() || value == null) {
      setError("Indique un nom et un montant.");
      return;
    }
    const parsedDay = day.trim() ? Math.min(31, Math.max(1, Math.round(Number(day)))) : null;
    const record: RecurringIncome = {
      id: initial?.id ?? uid(),
      name: name.trim(),
      amount: value,
      day: parsedDay && Number.isFinite(parsedDay) ? parsedDay : null,
      fromMonth: initial?.fromMonth ?? month,
      untilMonth: initial?.untilMonth ?? null,
      updatedAt: nowStamp(),
      deletedAt: null,
    };
    app.update((state) => ({ ...state, recurringIncomes: upsertById(state.recurringIncomes ?? [], record) }), initial ? "Modifié" : "Ajouté", record.name);
    onDone();
  }

  return (
    <div className="glass-soft mb-3 grid gap-3 p-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Nom">
          <input className="glass-input" value={name} onChange={(event) => setName(event.target.value)} placeholder="Participation de ma femme" />
        </Field>
        <Field label="Montant par mois (€)">
          <input className="glass-input" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label="Jour d'arrivée" hint="Facultatif">
          <input className="glass-input" inputMode="numeric" value={day} onChange={(event) => setDay(event.target.value)} placeholder="30" />
        </Field>
      </div>
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="add-btn" onClick={submit}>Enregistrer</button>
        <button type="button" className="ghost-btn" onClick={onDone}>Annuler</button>
      </div>
    </div>
  );
}

export function GreenGoalCard() {
  const app = useFinance();
  const goal = greenGoal(app.state, app.today);
  if (!goal) return null;
  const over = goal.spendable < 0;
  const monthName = formatMonth(goal.targetMonth).split(" ")[0].toLowerCase();
  return (
    <Glass title={`Objectif : vert en ${monthName}`}>
      <div className="glass-soft p-4">
        <p className={`text-2xl font-semibold tabular-nums ${over ? "text-rose-300" : "text-emerald-300"}`}>
          {over ? `Dépassement : ${euro(Math.abs(goal.spendable))}` : `Tu peux encore dépenser ${euro(goal.spendable)}`}
        </p>
        <p className="mt-1 text-sm text-white/65">
          Limite avant la paye de {monthName} : {euro(goal.limit, 0)}
        </p>
        <p className="mt-2 text-xs text-white/50">
          Pour être à 0 € ou plus juste après la paye de {monthName}, une fois les charges fixes du mois passées. Baisse à chaque dépense que tu rentres.
        </p>
      </div>
    </Glass>
  );
}
