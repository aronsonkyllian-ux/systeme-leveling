"use client";

import { useState } from "react";
import { Bitcoin, Landmark, Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { Empty, Field, Glass, MonthNav, Segmented, Stat, euro, parseEuro } from "@/components/kit";
import { StackedBars } from "@/components/charts";
import { formatMonth, formatShortDate, monthOf, nowStamp, uid } from "@/lib/dates";
import { alive, softDeleteById, upsertById, versementSummary } from "@/lib/finance";
import { ACCOUNT_LABELS, type VersementAccount } from "@/lib/types";

export function VersementsView() {
  const app = useFinance();
  const [month, setMonth] = useState(monthOf(app.today));
  const summary = versementSummary(app.state, month);
  const planned = app.state.settings.planned;
  const list = alive(app.state.versements)
    .filter((item) => monthOf(item.date) === month)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Versements</h1>
        <MonthNav month={month} onChange={setMonth} />
      </div>
      <p className="-mt-2 text-sm text-white/60">Ce que tu mets sur Trade Republic et en crypto, sans suivi des cours.</p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Trade Republic" value={euro(summary.month["trade-republic"])} sub={planned.tradeRepublic > 0 ? `prévu ${euro(planned.tradeRepublic, 0)}` : formatMonth(month)} tone="save" />
        <Stat label="Crypto" value={euro(summary.month.crypto)} sub={planned.crypto > 0 ? `prévu ${euro(planned.crypto, 0)}` : formatMonth(month)} tone="save" />
        <Stat label="Total depuis le début" value={euro(summary.grandTotal, 0)} sub={`TR ${euro(summary.total["trade-republic"], 0)} · Crypto ${euro(summary.total.crypto, 0)}`} />
      </div>

      <AddVersement />

      <Glass kicker="12 derniers mois" title="Versements par mois">
        <StackedBars rows={summary.series.map((point) => ({ month: point.month, a: point.tradeRepublic, b: point.crypto }))} />
        <div className="mt-3 flex gap-4 text-xs text-white/70">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-cyan-400" /> Trade Republic</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-violet-400" /> Crypto</span>
        </div>
      </Glass>

      <Glass kicker={formatMonth(month)} title="Détail du mois">
        {list.length === 0 ? <Empty>Aucun versement ce mois-ci.</Empty> : null}
        <ul className="grid gap-1">
          {list.map((item) => {
            const Icon = item.account === "crypto" ? Bitcoin : Landmark;
            return (
              <li key={item.id} className="row">
                <span className={`cat-icon ${item.account === "crypto" ? "text-violet-300" : "text-cyan-300"}`}>
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{ACCOUNT_LABELS[item.account]}</p>
                  <p className="text-xs text-white/55">
                    {formatShortDate(item.date)}
                    {item.note ? ` · ${item.note}` : ""}
                  </p>
                </div>
                <span className="text-sm font-medium text-cyan-200 tabular-nums">{euro(item.amount)}</span>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Supprimer le versement"
                  onClick={() => app.update((state) => ({ ...state, versements: softDeleteById(state.versements, item.id, nowStamp()) }), "Versement supprimé")}
                >
                  <Trash2 />
                </button>
              </li>
            );
          })}
        </ul>
      </Glass>
    </>
  );
}

function AddVersement() {
  const app = useFinance();
  const [account, setAccount] = useState<VersementAccount>("trade-republic");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(app.today);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  return (
    <Glass kicker="Nouveau" title="Ajouter un versement">
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const value = parseEuro(amount);
          if (value == null || value <= 0) {
            setError("Montant invalide.");
            return;
          }
          const now = nowStamp();
          app.update(
            (state) => ({
              ...state,
              versements: upsertById(state.versements, { id: uid(), date: date || app.today, account, amount: value, note: note.trim(), updatedAt: now, deletedAt: null }),
            }),
            `${euro(value)} sur ${ACCOUNT_LABELS[account]}`,
          );
          setAmount("");
          setNote("");
          setError("");
        }}
      >
        <Segmented
          label="Compte"
          value={account}
          onChange={setAccount}
          options={[
            { value: "trade-republic", label: "Trade Republic" },
            { value: "crypto", label: "Crypto" },
          ]}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Montant (€)">
            <input className="glass-input" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
          </Field>
          <Field label="Date">
            <input className="glass-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field label="Note" hint="Facultatif">
            <input className="glass-input" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Plan d'épargne ETF" />
          </Field>
        </div>
        {error ? <p className="text-sm text-rose-300">{error}</p> : null}
        <div>
          <button type="submit" className="add-btn">Ajouter</button>
        </div>
      </form>
    </Glass>
  );
}
