"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { Empty, Field, Glass, euro } from "@/components/kit";
import { formatShortDate, monthOf, nowStamp, uid } from "@/lib/dates";
import { activeIncomes, alive, balanceForecast, softDeleteById, upsertById } from "@/lib/finance";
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
  const forecast = balanceForecast(app.state, app.today);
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
      {balance && forecast ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="glass-soft p-3">
            <p className="text-xs text-white/55">Solde au {formatShortDate(balance.date)}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${balance.amount < 0 ? "text-rose-300" : "text-white"}`}>{euro(balance.amount)}</p>
          </div>
          <div className="glass-soft p-3">
            <p className="text-xs text-white/55">Prévision au {formatShortDate(forecast.endDate)}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${forecast.projected < 0 ? "text-rose-300" : "text-emerald-300"}`}>{euro(forecast.projected)}</p>
          </div>
        </div>
      ) : (
        <Empty>Indique le solde actuel de ton compte pour voir la prévision de fin de mois.</Empty>
      )}

      {forecast ? (
        <dl className="mt-3 grid gap-1 text-sm">
          {forecast.salaryIn > 0 ? (
            <div className="flex justify-between gap-2"><dt className="text-white/65">+ Paye à venir</dt><dd className="tabular-nums text-emerald-300">{euro(forecast.salaryIn)}</dd></div>
          ) : null}
          {forecast.extraIn > 0 ? (
            <div className="flex justify-between gap-2"><dt className="text-white/65">+ Autres rentrées à venir</dt><dd className="tabular-nums text-emerald-300">{euro(forecast.extraIn)}</dd></div>
          ) : null}
          {forecast.fixedOut > 0 ? (
            <div className="flex justify-between gap-2"><dt className="text-white/65">− Charges fixes à prélever</dt><dd className="tabular-nums text-rose-300">{euro(forecast.fixedOut)}</dd></div>
          ) : null}
          {forecast.variableOut > 0 ? (
            <div className="flex justify-between gap-2"><dt className="text-white/65">− Dépenses après le {formatShortDate(forecast.date)}</dt><dd className="tabular-nums text-rose-300">{euro(forecast.variableOut)}</dd></div>
          ) : null}
          {forecast.savingsOut > 0 ? (
            <div className="flex justify-between gap-2"><dt className="text-white/65">− Versements et projets après le {formatShortDate(forecast.date)}</dt><dd className="tabular-nums text-cyan-300">{euro(forecast.savingsOut)}</dd></div>
          ) : null}
        </dl>
      ) : null}

      {forecast?.salaryMissing ? (
        <p className="mt-2 text-xs text-amber-200">Ta paye arrive avant la fin du mois mais son montant n&apos;est pas saisi : la prévision ne la compte pas.</p>
      ) : null}
      {forecast && forecast.fixedNoDay > 0 ? (
        <p className="mt-2 text-xs text-white/50">
          {euro(forecast.fixedNoDay)} de charges fixes n&apos;ont pas de jour de prélèvement : elles sont supposées déjà passées dans ton solde. Ajoute leur jour dans Budget pour les compter si elles passent plus tard.
        </p>
      ) : null}
      {forecast ? (
        <p className="mt-2 text-xs text-white/50">Mets ton solde à jour quand tu veux : la prévision repart toujours du dernier solde saisi.</p>
      ) : null}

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
