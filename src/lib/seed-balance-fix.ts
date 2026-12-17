import { SEED_BALANCE_AMOUNT, SEED_BALANCE_DATE, SEED_BALANCE_STAMP } from "@/lib/seed-income-balance";
import type { AppState } from "@/lib/types";

/**
 * Correction unique du 2026-12-17 : le solde importé (-1 783 €) portait l'horodatage de minuit,
 * donc des mouvements datés du 17 décembre mais saisis avant le relevé (versements, projets…)
 * étaient retirés une deuxième fois (76 € de trop sur son téléphone).
 * Kyllian confirme que -1 783 € comprend déjà ses 78 € de dépenses. On remet donc le solde à -1 783 €
 * avec l'heure de cette correction : rien de ce qui a été saisi avant (dépenses, versements, projets) n'est retiré.
 * Ne touche pas un solde que Kyllian a mis à jour lui-même, et ne supprime aucune donnée.
 */
export function applyBalanceMovesFix(state: AppState, now: string): AppState {
  if (state.meta?.balanceMovesFrom2026_12) return state;
  const seeded = state.balance && state.balance.date === SEED_BALANCE_DATE && state.balance.updatedAt === SEED_BALANCE_STAMP;
  if (!seeded || !state.balance) return state;
  // Le solde redevient -1 783 € avec l'heure de la correction : tout ce qui a été saisi avant est déjà dedans.
  return {
    ...state,
    balance: { ...state.balance, amount: SEED_BALANCE_AMOUNT, updatedAt: now },
    meta: { ...(state.meta ?? {}), balanceMovesFrom2026_12: now },
  };
}
