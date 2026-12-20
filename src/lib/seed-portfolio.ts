import type { AppState, Holding } from "@/lib/types";

export const INITIAL_HOLDINGS: Omit<Holding, "updatedAt" | "deletedAt">[] = [
  {
    id: "holding-asc",
    ticker: "ASC",
    name: "Ardmore Shipping",
    kind: "stock",
    account: "Trade Republic",
    quantity: 1.714961,
    avgPriceEur: 17.49,
    boughtOn: "2026-12-07",
  },
  {
    id: "holding-lpg",
    ticker: "LPG",
    name: "Dorian LPG",
    kind: "stock",
    account: "Trade Republic",
    quantity: 1.010101,
    avgPriceEur: 44.55,
    boughtOn: "2026-12-07",
  },
  {
    id: "holding-nue",
    ticker: "NUE",
    name: "Nucor Corporation",
    kind: "stock",
    account: "Trade Republic",
    quantity: 0.153714,
    avgPriceEur: 240.71,
    boughtOn: "2026-12-11",
  },
  {
    id: "holding-psx",
    ticker: "PSX",
    name: "Phillips 66",
    kind: "stock",
    account: "Trade Republic",
    quantity: 0.093153,
    avgPriceEur: 225.64,
    boughtOn: "2026-12-16",
  },
  {
    id: "holding-dfin",
    ticker: "DFIN",
    name: "Donnelley Financial",
    kind: "stock",
    account: "Trade Republic",
    quantity: 0.37037,
    avgPriceEur: 56.7,
    boughtOn: "2026-12-16",
  },
  {
    id: "holding-eth",
    ticker: "ETH",
    name: "Ethereum (BETH)",
    kind: "crypto",
    account: "OKX",
    quantity: 0.015237,
    avgPriceEur: 1319.16,
    boughtOn: "2026-12-04",
  },
];

/**
 * Migration unique v15 : importe le portefeuille actuel de Kyllian (5 actions Trade Republic + ETH OKX,
 * sans le don Intel ni CW8). Ne réécrit pas ses modifications ultérieures.
 */
export function applyPortfolioSeed(state: AppState, now: string): AppState {
  if (state.meta?.seedPortfolio2026_12) return state;
  const existing = [...(state.holdings ?? [])];
  for (const seed of INITIAL_HOLDINGS) {
    if (!existing.some((item) => item.id === seed.id)) {
      existing.push({ ...seed, updatedAt: now, deletedAt: null });
    }
  }
  return {
    ...state,
    holdings: existing,
    meta: { ...(state.meta ?? {}), seedPortfolio2026_12: now },
  };
}
