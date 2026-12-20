import { WIFE_INCOME_ID } from "@/lib/seed-income-balance";
import type { AppState, FixedExpense } from "@/lib/types";

export const WIFE_FIXED_ID = "fixe-2027-01-participation-femme";

/**
 * Migration unique v15 : la participation de la femme de Kyllian (700 €/mois dès janvier 2027)
 * passe directement en déduction (-700 €) dans les charges fixes, pour obtenir 1 499 € de charges nettes
 * et une seule rentrée mensuelle (Paye 3 400 €).
 */
export function applyWifeIntoFixedSeed(state: AppState, now: string): AppState {
  if (state.meta?.seedWifeIntoFixed2027_01) return state;

  const recurringIncomes = (state.recurringIncomes ?? []).map((item) =>
    item.id === WIFE_INCOME_ID && !item.deletedAt
      ? { ...item, deletedAt: now, updatedAt: now }
      : item,
  );

  const fixedExpenses = [...state.fixedExpenses];
  if (!fixedExpenses.some((item) => item.id === WIFE_FIXED_ID)) {
    const deduction: FixedExpense = {
      id: WIFE_FIXED_ID,
      name: "Participation femme",
      amount: -700,
      category: "Logement",
      kind: "fixe",
      debitDay: 1,
      fromMonth: "2027-01",
      untilMonth: null,
      updatedAt: now,
      deletedAt: null,
    };
    fixedExpenses.push(deduction);
  }

  return {
    ...state,
    recurringIncomes,
    fixedExpenses,
    meta: { ...(state.meta ?? {}), seedWifeIntoFixed2027_01: now },
  };
}
