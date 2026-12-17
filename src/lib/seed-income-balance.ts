import type { AppState, RecurringIncome } from "@/lib/types";

/**
 * Import unique du 2026-12-17 : participation mensuelle de la femme de Kyllian (700 €)
 * et solde de son compte ce jour-là (-1 783 €).
 * Identifiant fixe : deux appareils qui font l'import avant de se synchroniser
 * produisent la même ligne (pas de doublon à la fusion).
 */
export const WIFE_INCOME_ID = "revenu-2026-12-participation-femme";
export const SEED_BALANCE_DATE = "2026-12-17";
export const SEED_BALANCE_AMOUNT = -1783;
/** Horodatage fixe du solde importé : une saisie faite ensuite par Kyllian est plus récente et gagne. */
export const SEED_BALANCE_STAMP = "2026-12-17T00:00:00.000Z";

export function applyIncomeBalanceSeed(state: AppState, now: string): AppState {
  if (state.meta?.seedIncomeBalance2026_12) return state;
  const recurringIncomes = [...(state.recurringIncomes ?? [])];
  if (!recurringIncomes.some((item) => item.id === WIFE_INCOME_ID)) {
    const wife: RecurringIncome = {
      id: WIFE_INCOME_ID,
      name: "Participation de ma femme",
      amount: 700,
      day: null,
      fromMonth: "2026-12",
      untilMonth: null,
      updatedAt: now,
      deletedAt: null,
    };
    recurringIncomes.push(wife);
  }
  // Ne remplace jamais un solde déjà saisi.
  const balance = state.balance ?? { amount: SEED_BALANCE_AMOUNT, date: SEED_BALANCE_DATE, updatedAt: SEED_BALANCE_STAMP };
  return {
    ...state,
    recurringIncomes,
    balance,
    meta: { ...(state.meta ?? {}), seedIncomeBalance2026_12: now },
  };
}
