"use client";

import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useFinance } from "@/components/finance-provider";
import { CategoryIcon, colorAt, euro, parseEuro } from "@/components/kit";
import { nowStamp, uid } from "@/lib/dates";
import { activeCategories, upsertById } from "@/lib/finance";
import type { Useful } from "@/lib/types";

export function QuickAdd() {
  const app = useFinance();
  return (
    <Sheet open={app.quickAdd} onOpenChange={app.setQuickAdd}>
      <SheetContent side="bottom" className="sheet-glass max-h-[92dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <SheetHeader>
          <SheetTitle className="text-white">Nouvelle dépense</SheetTitle>
        </SheetHeader>
        {app.quickAdd ? <QuickAddForm onDone={() => app.setQuickAdd(false)} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function QuickAddForm({ onDone }: { onDone: () => void }) {
  const app = useFinance();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(app.today);
  const [useful, setUseful] = useState<Useful>("neutre");
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const categories = activeCategories(app.state);

  function save(category: string) {
    const value = parseEuro(amount);
    if (value == null || value <= 0) {
      setError("Tape d'abord le montant.");
      return;
    }
    const now = nowStamp();
    app.update(
      (state) => ({
        ...state,
        expenses: upsertById(state.expenses, {
          id: uid(),
          date: date || app.today,
          amount: value,
          category,
          note: note.trim(),
          useful,
          updatedAt: now,
          deletedAt: null,
        }),
      }),
      `${euro(value)} en ${category}`,
      "Dépense ajoutée.",
    );
    onDone();
  }

  return (
    <div className="grid gap-4 px-4">
      <label className="grid gap-1">
        <span className="text-xs text-white/60">Montant</span>
        <div className="flex items-baseline gap-2 border-b border-white/20 pb-1 focus-within:border-cyan-300">
          <input
            autoFocus
            inputMode="decimal"
            enterKeyHint="done"
            className="w-full bg-transparent text-4xl font-semibold tabular-nums text-white outline-none placeholder:text-white/25"
            placeholder="0,00"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setError("");
            }}
            aria-label="Montant en euros"
          />
          <span className="text-2xl text-white/60">€</span>
        </div>
      </label>
      <div>
        <p className="mb-2 text-xs text-white/60">Touche la catégorie pour enregistrer</p>
        <div className="grid grid-cols-4 gap-2">
          {categories.map((category, index) => (
            <button key={category.id} type="button" className="cat-chip" onClick={() => save(category.name)}>
              <CategoryIcon icon={category.icon} color={colorAt(index)} />
              <span className="line-clamp-1 text-[11px]">{category.name}</span>
            </button>
          ))}
        </div>
      </div>
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <button type="button" className="text-left text-sm text-white/60 underline-offset-4 hover:underline" onClick={() => setMore((value) => !value)}>
        {more ? "Moins d'options" : "Ajouter une note ou changer la date"}
      </button>
      {more ? (
        <div className="grid gap-3">
          <input className="glass-input" placeholder="Note (facultatif)" value={note} onChange={(event) => setNote(event.target.value)} />
          <input className="glass-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Date" />
          <label className="flex items-center gap-2 text-sm text-white/80">
            <input type="checkbox" checked={useful === "inutile"} onChange={(event) => setUseful(event.target.checked ? "inutile" : "neutre")} />
            Dépense évitable
          </label>
        </div>
      ) : null}
    </div>
  );
}
