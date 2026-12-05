export interface EthMarket {
  price: number;
  ath: number;
  athDate: string | null;
  /** Instant de la mesure (ISO). */
  fetchedAt: string;
}

const KEY = "systeme-eth-market-v1";
const URL = "https://api.coingecko.com/api/v3/coins/markets?vs_currency=eur&ids=ethereum";

export function readCachedMarket(): EthMarket | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    return parseCached(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function parseCached(value: unknown): EthMarket | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<EthMarket>;
  if (typeof item.price !== "number" || typeof item.ath !== "number" || typeof item.fetchedAt !== "string") return null;
  if (!(item.price > 0) || !(item.ath > 0)) return null;
  return { price: item.price, ath: item.ath, athDate: item.athDate ?? null, fetchedAt: item.fetchedAt };
}

/** Lit la réponse CoinGecko `coins/markets` pour l'ETH en euros. */
export function parseMarket(json: unknown, now = new Date()): EthMarket | null {
  const first = Array.isArray(json) ? (json[0] as Record<string, unknown> | undefined) : undefined;
  if (!first) return null;
  const price = Number(first.current_price);
  const ath = Number(first.ath);
  if (!(price > 0) || !(ath > 0)) return null;
  return {
    price,
    ath,
    athDate: typeof first.ath_date === "string" ? first.ath_date : null,
    fetchedAt: now.toISOString(),
  };
}

/** Prix actuel et plus haut historique de l'ETH. Renvoie null si le réseau ou l'API échoue. */
export async function fetchEthMarket(): Promise<EthMarket | null> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    const response = await fetch(URL, { signal: controller.signal, headers: { accept: "application/json" } });
    window.clearTimeout(timer);
    if (!response.ok) return null;
    const market = parseMarket(await response.json());
    if (market) {
      try {
        window.localStorage.setItem(KEY, JSON.stringify(market));
      } catch {
        // Le cache est facultatif.
      }
    }
    return market;
  } catch {
    return null;
  }
}

export interface Valuation {
  value: number;
  gain: number;
  gainPct: number | null;
}

export function valuation(quantity: number, invested: number, price: number): Valuation {
  const value = quantity * price;
  const gain = value - invested;
  return { value, gain, gainPct: invested > 0 ? gain / invested : null };
}

/** Avancement du prix actuel vers le plus haut historique, entre 0 et 1. */
export function athProgress(price: number, ath: number): number {
  if (!(ath > 0)) return 0;
  return Math.max(0, Math.min(1, price / ath));
}

/** Hausse nécessaire, en fraction, pour retrouver le plus haut historique. */
export function athUpside(price: number, ath: number): number | null {
  if (!(price > 0)) return null;
  return Math.max(0, ath / price - 1);
}
