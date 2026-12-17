import { monthOf } from "@/lib/dates";
import type { AppState, FixedExpense, FixedKind } from "@/lib/types";

/**
 * Import unique des paiements mensuels de Kyllian (feuille du 2026-12-17).
 * Les identifiants sont fixes pour que deux appareils qui font la migration
 * avant de se synchroniser produisent les mêmes lignes (pas de doublon à la fusion).
 */
export const SEED_FIXED_MONTH = "2026-12";

export const SEED_FIXED_2026_12: { id: string; name: string; amount: number; category: string; kind: FixedKind }[] = [
  { id: "fixe-2026-12-assurance-auto", name: "Assurance auto", amount: 111, category: "Transport", kind: "fixe" },
  { id: "fixe-2026-12-credit-1", name: "Crédit 1", amount: 137, category: "Autre", kind: "fixe" },
  { id: "fixe-2026-12-loyer", name: "Loyer", amount: 1176, category: "Logement", kind: "fixe" },
  { id: "fixe-2026-12-assurance-habitation", name: "Assurance habitation", amount: 50, category: "Logement", kind: "fixe" },
  { id: "fixe-2026-12-credit-2", name: "Crédit 2", amount: 166, category: "Autre", kind: "fixe" },
  { id: "fixe-2026-12-orange", name: "Orange", amount: 55, category: "Abonnements", kind: "abonnement" },
  { id: "fixe-2026-12-credit-3", name: "Crédit 3", amount: 186, category: "Autre", kind: "fixe" },
  { id: "fixe-2026-12-assurance-famille", name: "Assurance famille", amount: 300, category: "Santé", kind: "fixe" },
  { id: "fixe-2026-12-assurance-deces", name: "Assurance décès", amount: 18, category: "Santé", kind: "fixe" },
];

/**
 * Repart propre : supprime (suppression douce, pour que la synchro la propage)
 * les charges fixes encore actives, puis ajoute les 9 paiements. Ne s'exécute
 * qu'une fois : le marqueur meta.seedFixed2026_12 est enregistré dans l'état.
 */
export function applyFixedSeed(state: AppState, today: string, now: string): AppState {
  if (state.meta?.seedFixed2026_12) return state;
  const seedIds = new Set(SEED_FIXED_2026_12.map((item) => item.id));
  const kept = state.fixedExpenses
    .filter((item) => !seedIds.has(item.id))
    .map((item) => (item.deletedAt ? item : { ...item, deletedAt: now, updatedAt: now }));
  const fromMonth = monthOf(today) < SEED_FIXED_MONTH ? monthOf(today) : SEED_FIXED_MONTH;
  const seeded: FixedExpense[] = SEED_FIXED_2026_12.map((item) => ({
    ...item,
    debitDay: null,
    fromMonth,
    untilMonth: null,
    updatedAt: now,
    deletedAt: null,
  }));
  return {
    ...state,
    fixedExpenses: [...kept, ...seeded],
    meta: { ...(state.meta ?? {}), seedFixed2026_12: now },
  };
}
