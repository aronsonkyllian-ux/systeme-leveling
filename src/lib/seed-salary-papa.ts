import { SEED_STAMP } from "@/lib/defaults";
import type { AppState, FixedExpense } from "@/lib/types";

/**
 * Import unique du 2026-12-17 : salaire habituel de 3 400 € versé vers le 3 (le salaire de décembre
 * arrive le 3 janvier 2027), et remboursement de 1 000 € au papa de Kyllian en janvier 2027.
 * Identifiant fixe pour le remboursement : pas de doublon si deux appareils font l'import.
 */
export const PAPA_ID = "fixe-2027-01-remboursement-papa";
export const SALARY_FROM_MONTH = "2027-01";

export function applySalaryPapaSeed(state: AppState, now: string): AppState {
  if (state.meta?.seedSalary2027_01) return state;
  const settings = { ...state.settings };
  // Jour de paye : seulement s'il ne l'a jamais réglé lui-même.
  if (settings.updatedAt === SEED_STAMP && settings.payDay === 1) settings.payDay = 3;
  if (settings.monthlySalary == null) {
    settings.monthlySalary = 3400;
    settings.salaryFromMonth = SALARY_FROM_MONTH;
  }
  const fixedExpenses = [...state.fixedExpenses];
  if (!fixedExpenses.some((item) => item.id === PAPA_ID)) {
    const papa: FixedExpense = {
      id: PAPA_ID,
      name: "Remboursement papa",
      amount: 1000,
      category: "Autre",
      kind: "fixe",
      debitDay: 5,
      fromMonth: "2027-01",
      untilMonth: "2027-01",
      updatedAt: now,
      deletedAt: null,
    };
    fixedExpenses.push(papa);
  }
  return { ...state, settings, fixedExpenses, meta: { ...(state.meta ?? {}), seedSalary2027_01: now } };
}
