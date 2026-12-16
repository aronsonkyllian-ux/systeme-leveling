"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { Empty, Field, Glass, MonthNav, Stat, euro, parseEuro } from "@/components/kit";
import { formatMonth, formatShortDate, monthOf, nowStamp, uid } from "@/lib/dates";
import { alive, saleProfit, softDeleteById, upsertById, vintedSummary } from "@/lib/finance";

export function VintedView() {
  const app = useFinance();
  const [month, setMonth] = useState(monthOf(app.today));
  const summary = vintedSummary(app.state, month);
  const list = alive(app.state.vintedSales)
    .filter((item) => monthOf(item.date) === month)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Vinted</h1>
        <MonthNav month={month} onChange={setMonth} />
      </div>
      <p className="-mt-2 text-sm text-white/60">Tes ventes à part : elles ne comptent pas dans le budget du mois.</p>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Chiffre d'affaires" value={euro(summary.revenue, 0)} tone="in" />
        <Stat label="Bénéfice" value={euro(summary.profit, 0)} tone={summary.profit < 0 ? "out" : "in"} />
        <Stat label="Ventes" value={String(summary.count)} />
      </div>
      <p className="text-xs text-white/55">
        Depuis le début : {summary.totalCount} vente{summary.totalCount > 1 ? "s" : ""}, {euro(summary.totalRevenue, 0)} encaissés, {euro(summary.totalProfit, 0)} de bénéfice.
      </p>

      <AddSale />

      <Glass kicker={formatMonth(month)} title="Ventes du mois">
        {list.length === 0 ? <Empty>Aucune vente ce mois-ci.</Empty> : null}
        <ul className="grid gap-1">
          {list.map((sale) => {
            const profit = saleProfit(sale);
            return (
              <li key={sale.id} className="row">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{sale.item || "Vente"}</p>
                  <p className="text-xs text-white/55">
                    {formatShortDate(sale.date)}
                    {sale.cost != null ? ` · acheté ${euro(sale.cost)}` : ""}
                    {sale.fees ? ` · frais ${euro(sale.fees)}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-emerald-300 tabular-nums">{euro(sale.price)}</p>
                  <p className={`text-xs tabular-nums ${profit < 0 ? "text-rose-300" : "text-white/55"}`}>bénéfice {euro(profit)}</p>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Supprimer la vente"
                  onClick={() => app.update((state) => ({ ...state, vintedSales: softDeleteById(state.vintedSales, sale.id, nowStamp()) }), "Vente supprimée")}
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

function AddSale() {
  const app = useFinance();
  const [item, setItem] = useState("");
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [fees, setFees] = useState("");
  const [date, setDate] = useState(app.today);
  const [error, setError] = useState("");

  return (
    <Glass kicker="Nouvelle vente" title="Ajouter une vente">
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const value = parseEuro(price);
          const costValue = cost.trim() ? parseEuro(cost) : null;
          const feesValue = fees.trim() ? parseEuro(fees) : null;
          if (value == null || value <= 0 || (cost.trim() && costValue == null) || (fees.trim() && feesValue == null)) {
            setError("Vérifie les montants.");
            return;
          }
          const now = nowStamp();
          app.update(
            (state) => ({
              ...state,
              vintedSales: upsertById(state.vintedSales, { id: uid(), date: date || app.today, item: item.trim(), price: value, cost: costValue, fees: feesValue, updatedAt: now, deletedAt: null }),
            }),
            `Vente de ${euro(value)} ajoutée`,
          );
          setItem("");
          setPrice("");
          setCost("");
          setFees("");
          setError("");
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Article">
            <input className="glass-input" value={item} onChange={(event) => setItem(event.target.value)} placeholder="Veste Nike" />
          </Field>
          <Field label="Prix de vente (€)">
            <input className="glass-input" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} />
          </Field>
          <Field label="Prix d'achat (€)" hint="Facultatif">
            <input className="glass-input" inputMode="decimal" value={cost} onChange={(event) => setCost(event.target.value)} />
          </Field>
          <Field label="Frais (€)" hint="Facultatif">
            <input className="glass-input" inputMode="decimal" value={fees} onChange={(event) => setFees(event.target.value)} />
          </Field>
          <Field label="Date">
            <input className="glass-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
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
