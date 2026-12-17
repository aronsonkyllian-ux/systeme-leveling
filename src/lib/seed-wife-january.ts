import { WIFE_INCOME_ID } from "@/lib/seed-income-balance";
import type { AppState } from "@/lib/types";

/**
 * Correction unique du 2026-12-17 : la participation de la femme de Kyllian commence en janvier 2027,
 * pas en décembre 2026. Ne touche pas une ligne qu'il a supprimée.
 */
export const WIFE_INCOME_START = "2027-01";

export function applyWifeJanuaryFix(state: AppState, now: string): AppState {
  if (state.meta?.seedWifeIncome2027_01) return state;
  const recurringIncomes = (state.recurringIncomes ?? []).map((item) =>
    item.id === WIFE_INCOME_ID && !item.deletedAt && item.fromMonth !== WIFE_INCOME_START
      ? { ...item, fromMonth: WIFE_INCOME_START, updatedAt: now }
      : item,
  );
  return { ...state, recurringIncomes, meta: { ...(state.meta ?? {}), seedWifeIncome2027_01: now } };
}
