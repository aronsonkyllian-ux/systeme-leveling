import { roundMoney } from "@/lib/format";
import type { Holding } from "@/lib/types";

export const QUOTES_ENDPOINT = "https://kmgtbdaqoryjeerqwwdv.supabase.co/functions/v1/quotes";
const CACHE_KEY = "finances_quotes_v1";

export interface Quote {
  ticker: string;
  priceEur: number;
  priceNative: number;
  currency: string;
  dayChangePct: number | null;
  source: string;
}

export interface QuotesCache {
  updatedAt: string;
  usdToEur?: number;
  quotes: Record<string, Quote>;
}

export function loadCachedQuotes(): QuotesCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuotesCache;
    if (!parsed || typeof parsed !== "object" || !parsed.quotes) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCachedQuotes(data: QuotesCache): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Stockage plein ou bloqué.
  }
}

async function fetchCoinbaseCrypto(ticker: string): Promise<Quote | null> {
  const base = ticker.toUpperCase() === "BETH" ? "ETH" : ticker.toUpperCase();
  try {
    const res = await fetch(`https://api.coinbase.com/v2/prices/${encodeURIComponent(base)}-EUR/spot`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { amount?: string } };
    const amount = Number(json?.data?.amount);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    return {
      ticker: ticker.toUpperCase(),
      priceEur: Math.round(amount * 10000) / 10000,
      priceNative: Math.round(amount * 10000) / 10000,
      currency: "EUR",
      dayChangePct: null,
      source: "coinbase",
    };
  } catch {
    return null;
  }
}

export async function fetchLiveQuotes(holdings: Holding[]): Promise<QuotesCache | null> {
  const stocks = [...new Set(holdings.filter((h) => h.kind === "stock").map((h) => h.ticker.trim().toUpperCase()).filter(Boolean))];
  const cryptos = [...new Set(holdings.filter((h) => h.kind === "crypto").map((h) => h.ticker.trim().toUpperCase()).filter(Boolean))];
  if (stocks.length === 0 && cryptos.length === 0) return null;

  const params = new URLSearchParams();
  if (stocks.length) params.set("stocks", stocks.join(","));
  if (cryptos.length) params.set("crypto", cryptos.join(","));

  const previous = loadCachedQuotes();
  const mergedQuotes: Record<string, Quote> = { ...(previous?.quotes ?? {}) };
  let updatedAt: string | null = null;
  let usdToEur = previous?.usdToEur;

  try {
    const res = await fetch(`${QUOTES_ENDPOINT}?${params.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as QuotesCache;
      if (json && json.quotes && typeof json.quotes === "object") {
        for (const [k, v] of Object.entries(json.quotes)) {
          if (v && Number.isFinite(v.priceEur) && v.priceEur > 0) {
            mergedQuotes[k.toUpperCase()] = v;
          }
        }
        updatedAt = json.updatedAt || new Date().toISOString();
        if (typeof json.usdToEur === "number") usdToEur = json.usdToEur;
      }
    }
  } catch {
    // Fallback ci-dessous pour les cryptos + cache pour les actions.
  }

  // Fallback direct Coinbase pour toute crypto manquante si l'endpoint principal n'a pas répondu.
  if (!updatedAt && cryptos.length > 0) {
    const results = await Promise.all(cryptos.map((c) => fetchCoinbaseCrypto(c)));
    let any = false;
    for (const item of results) {
      if (item) {
        mergedQuotes[item.ticker] = item;
        any = true;
      }
    }
    if (any) updatedAt = new Date().toISOString();
  }

  if (!updatedAt) return previous;
  const next: QuotesCache = { updatedAt, usdToEur, quotes: mergedQuotes };
  saveCachedQuotes(next);
  return next;
}

export interface EvaluatedHolding {
  holding: Holding;
  investedEur: number;
  livePriceEur: number | null;
  currentValueEur: number;
  pnlEur: number;
  pnlPct: number | null;
  dayChangePct: number | null;
  hasLivePrice: boolean;
}

export interface PortfolioSummary {
  rows: EvaluatedHolding[];
  stocks: EvaluatedHolding[];
  cryptos: EvaluatedHolding[];
  investedEur: number;
  currentValueEur: number;
  pnlEur: number;
  pnlPct: number | null;
  stocksValueEur: number;
  stocksInvestedEur: number;
  stocksPnlEur: number;
  stocksPnlPct: number | null;
  cryptoValueEur: number;
  cryptoInvestedEur: number;
  cryptoPnlEur: number;
  cryptoPnlPct: number | null;
  stocksSharePct: number;
  cryptoSharePct: number;
}

export function evaluatePortfolio(holdings: Holding[], quotes: Record<string, Quote>): PortfolioSummary {
  const rows: EvaluatedHolding[] = holdings.map((holding) => {
    const investedEur = roundMoney(holding.quantity * holding.avgPriceEur);
    const q = quotes[holding.ticker.trim().toUpperCase()];
    const hasLivePrice = Boolean(q && Number.isFinite(q.priceEur) && q.priceEur > 0);
    const livePriceEur = hasLivePrice ? q.priceEur : null;
    const currentValueEur = hasLivePrice && livePriceEur != null ? roundMoney(holding.quantity * livePriceEur) : investedEur;
    const pnlEur = roundMoney(currentValueEur - investedEur);
    const pnlPct = hasLivePrice && investedEur > 0 ? Math.round((pnlEur / investedEur) * 10000) / 100 : null;
    return {
      holding,
      investedEur,
      livePriceEur,
      currentValueEur,
      pnlEur,
      pnlPct,
      dayChangePct: q?.dayChangePct ?? null,
      hasLivePrice,
    };
  });

  const stocks = rows.filter((r) => r.holding.kind === "stock").sort((a, b) => b.currentValueEur - a.currentValueEur);
  const cryptos = rows.filter((r) => r.holding.kind === "crypto").sort((a, b) => b.currentValueEur - a.currentValueEur);

  const sumBy = (list: EvaluatedHolding[], fn: (r: EvaluatedHolding) => number) =>
    roundMoney(list.reduce((acc, r) => acc + fn(r), 0));

  const stocksInvestedEur = sumBy(stocks, (r) => r.investedEur);
  const stocksValueEur = sumBy(stocks, (r) => r.currentValueEur);
  const stocksPnlEur = roundMoney(stocksValueEur - stocksInvestedEur);
  const stocksPnlPct = stocksInvestedEur > 0 && stocks.some((r) => r.hasLivePrice)
    ? Math.round((stocksPnlEur / stocksInvestedEur) * 10000) / 100
    : null;

  const cryptoInvestedEur = sumBy(cryptos, (r) => r.investedEur);
  const cryptoValueEur = sumBy(cryptos, (r) => r.currentValueEur);
  const cryptoPnlEur = roundMoney(cryptoValueEur - cryptoInvestedEur);
  const cryptoPnlPct = cryptoInvestedEur > 0 && cryptos.some((r) => r.hasLivePrice)
    ? Math.round((cryptoPnlEur / cryptoInvestedEur) * 10000) / 100
    : null;

  const investedEur = roundMoney(stocksInvestedEur + cryptoInvestedEur);
  const currentValueEur = roundMoney(stocksValueEur + cryptoValueEur);
  const pnlEur = roundMoney(currentValueEur - investedEur);
  const pnlPct = investedEur > 0 && rows.some((r) => r.hasLivePrice)
    ? Math.round((pnlEur / investedEur) * 10000) / 100
    : null;

  const stocksSharePct = currentValueEur > 0 ? Math.round((stocksValueEur / currentValueEur) * 1000) / 10 : 0;
  const cryptoSharePct = currentValueEur > 0 ? Math.round((100 - stocksSharePct) * 10) / 10 : 0;

  return {
    rows,
    stocks,
    cryptos,
    investedEur,
    currentValueEur,
    pnlEur,
    pnlPct,
    stocksValueEur,
    stocksInvestedEur,
    stocksPnlEur,
    stocksPnlPct,
    cryptoValueEur,
    cryptoInvestedEur,
    cryptoPnlEur,
    cryptoPnlPct,
    stocksSharePct,
    cryptoSharePct,
  };
}
