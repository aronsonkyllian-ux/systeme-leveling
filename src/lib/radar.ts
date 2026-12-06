import { BASE_PATH } from "@/lib/routes";

export const RADAR_STALE_MS = 36 * 60 * 60 * 1000;
export const TRADE_STALE_MS = 3 * 60 * 60 * 1000;

export type RadarLight = "red" | "orange" | "green";

export type RadarReason = {
  text: string;
  value: string | null;
  source: string | null;
  url: string | null;
};

export type RadarTranche = {
  tranche: number;
  amountEur: number | null;
  trigger: string;
  done: boolean;
};

export type RadarBotSetting = { name: string; value: string };

export type RadarBot = {
  pair: string;
  budgetEur: number | null;
  settings: RadarBotSetting[];
};

export type RadarSide = {
  light: RadarLight | null;
  label: string;
  title: string;
  coin: string | null;
  summary: string;
  reasons: RadarReason[];
  plan: RadarTranche[];
  bot: RadarBot | null;
};


export type TradeSide = "long" | "short";
export type TradeResult = "gagnant" | "perdant" | "ouvert" | "temps";
export type TradeKind = "live" | "retro";
export type TradeTrend = "baisse" | "hausse" | "flou";

export type TradeSignal = {
  pair: string;
  side: TradeSide | null;
  sideFr: string;
  entry: number | null;
  sl: number | null;
  tp: number | null;
  leverage: number | null;
  rr: number | null;
  riskEur: number | null;
  liqEstimee: number | null;
  contracts: number | null;
  reasons: string[];
};

export type TradeZone = {
  lo: number | null;
  hi: number | null;
  force: number | null;
  niveaux: string[];
};

export type TradeFlow = {
  bookImbalance: number | null;
  taker3hBuyUsdt: number | null;
  taker3hSellUsdt: number | null;
  cvd1hUsdt: number | null;
  oiChg4hPct: number | null;
  longShortRatio: number | null;
  funding: number | null;
  liq1hUsdt: number | null;
  confirmedFor: string | null;
};

export type TradePair = {
  pair: string;
  price: number | null;
  trend: TradeTrend | null;
  sideAllowed: string | null;
  why: string;
  resistances: TradeZone[];
  supports: TradeZone[];
  flow: TradeFlow | null;
  blocks: string[];
};

export type TradePosition = {
  date: string;
  pair: string;
  side: TradeSide | null;
  sideFr: string;
  entry: number | null;
  sl: number | null;
  tp: number | null;
  leverage: number | null;
  result: TradeResult | null;
  exit: number | null;
  exitDate: string | null;
  pnlEur: number | null;
  r: number | null;
  kind: TradeKind | null;
};

export type TradeStats = {
  equityEur: number | null;
  pnlEur: number | null;
  winRate: number | null;
  avgR: number | null;
  maxDdPct: number | null;
  nTrades: number;
  nOpen: number;
  nWin: number;
  nPositive: number;
  nLoss: number;
  nTime: number;
};

export type EquityPoint = { t: string; eur: number };

export type RadarTrade = {
  capitalEur: number | null;
  riskPct: number | null;
  updatedAt: string | null;
  status: string;
  signals: TradeSignal[];
  pairs: TradePair[];
  history: TradePosition[];
  stats: TradeStats;
  statsRetro: TradeStats;
  equityCurve: EquityPoint[];
  equityCurveRetro: EquityPoint[];
  notes: string[];
};

export type RadarMarket = {
  btc: number | null;
  eth: number | null;
  fng: number | null;
  regime: string | null;
  ethRegime: string | null;
  etfBtc5: number | null;
  etfEth5: number | null;
};

export type RadarState = {
  version: number;
  updatedAt: string;
  A: RadarSide;
  B: RadarSide;
  market: RadarMarket;
  vetoes: string[];
  sources: Record<string, string>;
  changed: boolean;
  trade: RadarTrade | null;
};

export type RadarHistoryEntry = {
  updatedAt: string;
  A: { light: RadarLight | null; label: string };
  B: { light: RadarLight | null; label: string };
  coin: string | null;
  btc: number | null;
  eth: number | null;
  fng: number | null;
  regime: string | null;
};

function asString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim().replace(/\s/g, "").replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function parseLight(value: unknown): RadarLight | null {
  const text = asString(value);
  if (!text) return null;
  const lower = text.toLowerCase();
  if (text.includes("🟢") || /\b(green|vert|acheter)\b/i.test(text)) return "green";
  if (text.includes("🟠") || /\b(orange|préparer|preparer)\b/i.test(text)) return "orange";
  if (text.includes("🔴") || /\b(red|rouge|attendre)\b/i.test(text)) return "red";
  if (lower === "green" || lower === "vert") return "green";
  if (lower === "orange") return "orange";
  if (lower === "red" || lower === "rouge") return "red";
  return null;
}

export function lightLabel(light: RadarLight | null, fallback = ""): string {
  if (fallback) return fallback;
  if (light === "green") return "🟢 acheter";
  if (light === "orange") return "🟠 se préparer";
  if (light === "red") return "🔴 attendre";
  return "Verdict indisponible";
}

function parseReason(value: unknown): RadarReason | null {
  if (typeof value === "string") {
    const text = value.trim();
    return text ? { text, value: null, source: null, url: null } : null;
  }
  const row = asRecord(value);
  const text = asString(row.text) || asString(row.title) || asString(row.reason);
  if (!text) return null;
  const url = asString(row.url);
  return {
    text,
    value: asString(row.value) || null,
    source: asString(row.source) || null,
    url: url && /^https?:\/\//i.test(url) ? url : null,
  };
}

function parsePlan(value: unknown): RadarTranche[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item, index) => {
      const row = asRecord(item);
      return {
        tranche: asNumber(row.tranche) ?? index + 1,
        amountEur: asNumber(row.amount_eur ?? row.amountEur),
        trigger: asString(row.trigger) || asString(row.label),
        done: row.done === true,
      };
    })
    .filter((item) => item.trigger || item.amountEur != null);
}

function parseBot(value: unknown): RadarBot | null {
  const row = asRecord(value);
  if (!value || typeof value !== "object") return null;
  const settings = Array.isArray(row.settings)
    ? row.settings
        .map((item) => {
          const setting = asRecord(item);
          const name = asString(setting.name) || asString(setting.label);
          const settingValue = asString(setting.value);
          return name && settingValue ? { name, value: settingValue } : null;
        })
        .filter((item): item is RadarBotSetting => item != null)
    : [];
  const pair = asString(row.pair) || asString(row.coin);
  if (!pair && settings.length === 0 && asNumber(row.budget_eur ?? row.budgetEur) == null) return null;
  return {
    pair,
    budgetEur: asNumber(row.budget_eur ?? row.budgetEur),
    settings,
  };
}

function parseSide(value: unknown, fallbackTitle: string, coinFromBot = false): RadarSide {
  const row = asRecord(value);
  const bot = parseBot(row.bot);
  const coin = asString(row.coin) || (coinFromBot ? bot?.pair ?? "" : "") || null;
  const light = parseLight(row.light) ?? parseLight(row.label);
  const title = asString(row.title) || fallbackTitle;
  return {
    light,
    label: lightLabel(light, asString(row.label)),
    title,
    coin,
    summary: asString(row.summary),
    reasons: Array.isArray(row.reasons) ? row.reasons.map(parseReason).filter((item): item is RadarReason => item != null) : [],
    plan: parsePlan(row.plan),
    bot,
  };
}

function parseSources(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [name, status] of Object.entries(value as Record<string, unknown>)) {
    const label = asString(status);
    if (name) out[name] = label || "—";
  }
  return out;
}


function parseStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return item.trim();
      const row = asRecord(item);
      return asString(row.text) || asString(row.title) || asString(row.reason) || asString(row.label);
    })
    .filter(Boolean);
}

function parseSideKind(value: unknown): TradeSide | null {
  const text = asString(value).toLowerCase();
  if (text === "long" || text === "achat") return "long";
  if (text === "short" || text === "vente") return "short";
  return null;
}

export function sideFrLabel(side: TradeSide | null, fallback = ""): string {
  if (fallback) return fallback;
  if (side === "long") return "achat";
  if (side === "short") return "vente";
  return "";
}

function parseResult(value: unknown): TradeResult | null {
  const text = asString(value).toLowerCase();
  if (text === "gagnant" || text === "win") return "gagnant";
  if (text === "perdant" || text === "loss" || text === "lose") return "perdant";
  if (text === "ouvert" || text === "open") return "ouvert";
  if (text === "temps" || text === "time" || text === "timeout") return "temps";
  return null;
}

function parseKind(value: unknown): TradeKind | null {
  const text = asString(value).toLowerCase();
  if (text === "live" || text === "papier") return "live";
  if (text === "retro" || text === "rétro" || text === "backtest") return "retro";
  return null;
}

function parseTrend(value: unknown): TradeTrend | null {
  const text = asString(value).toLowerCase();
  if (text === "baisse" || text === "down" || text === "bear") return "baisse";
  if (text === "hausse" || text === "up" || text === "bull") return "hausse";
  if (text === "flou" || text === "range" || text === "neutre") return "flou";
  return null;
}

function parseZone(value: unknown): TradeZone | null {
  const row = asRecord(value);
  const lo = asNumber(row.lo);
  const hi = asNumber(row.hi);
  const force = asNumber(row.force);
  const niveaux = parseStringList(row.niveaux);
  if (lo == null && hi == null && force == null && niveaux.length === 0) return null;
  return { lo, hi, force, niveaux };
}

function parseZones(value: unknown): TradeZone[] {
  if (!Array.isArray(value)) return [];
  return value.map(parseZone).filter((item): item is TradeZone => item != null);
}

function parseFlow(value: unknown): TradeFlow | null {
  if (value == null || typeof value !== "object") return null;
  const row = asRecord(value);
  return {
    bookImbalance: asNumber(row.book_imbalance ?? row.bookImbalance),
    taker3hBuyUsdt: asNumber(row.taker3h_buy_usdt ?? row.taker3hBuyUsdt),
    taker3hSellUsdt: asNumber(row.taker3h_sell_usdt ?? row.taker3hSellUsdt),
    cvd1hUsdt: asNumber(row.cvd_1h_usdt ?? row.cvd1hUsdt),
    oiChg4hPct: asNumber(row.oi_chg4h_pct ?? row.oiChg4hPct),
    longShortRatio: asNumber(row.long_short_ratio ?? row.longShortRatio),
    funding: asNumber(row.funding),
    liq1hUsdt: asNumber(row.liq_1h_usdt ?? row.liq1hUsdt),
    confirmedFor: asString(row.confirmed_for ?? row.confirmedFor) || null,
  };
}

function parseSignal(value: unknown): TradeSignal | null {
  const row = asRecord(value);
  const pair = asString(row.pair);
  const side = parseSideKind(row.side) ?? parseSideKind(row.side_fr ?? row.sideFr);
  if (!pair && side == null && asNumber(row.entry) == null) return null;
  return {
    pair,
    side,
    sideFr: sideFrLabel(side, asString(row.side_fr ?? row.sideFr)),
    entry: asNumber(row.entry),
    sl: asNumber(row.sl),
    tp: asNumber(row.tp),
    leverage: asNumber(row.leverage),
    rr: asNumber(row.rr),
    riskEur: asNumber(row.risk_eur ?? row.riskEur),
    liqEstimee: asNumber(row.liq_estimee ?? row.liqEstimee),
    contracts: asNumber(row.contracts),
    reasons: parseStringList(row.reasons),
  };
}

function parseTradePair(value: unknown): TradePair | null {
  const row = asRecord(value);
  const pair = asString(row.pair);
  if (!pair) return null;
  return {
    pair,
    price: asNumber(row.price),
    trend: parseTrend(row.trend),
    sideAllowed: asString(row.side_allowed ?? row.sideAllowed) || null,
    why: asString(row.why),
    resistances: parseZones(row.resistances),
    supports: parseZones(row.supports),
    flow: parseFlow(row.flow),
    blocks: parseStringList(row.blocks),
  };
}

function parsePosition(value: unknown): TradePosition | null {
  const row = asRecord(value);
  const date = asString(row.date);
  const pair = asString(row.pair);
  if (!date && !pair) return null;
  const side = parseSideKind(row.side) ?? parseSideKind(row.side_fr ?? row.sideFr);
  return {
    date,
    pair,
    side,
    sideFr: sideFrLabel(side, asString(row.side_fr ?? row.sideFr)),
    entry: asNumber(row.entry),
    sl: asNumber(row.sl),
    tp: asNumber(row.tp),
    leverage: asNumber(row.leverage),
    result: parseResult(row.result),
    exit: asNumber(row.exit),
    exitDate: asString(row.exit_date ?? row.exitDate) || null,
    pnlEur: asNumber(row.pnl_eur ?? row.pnlEur),
    r: asNumber(row.r),
    kind: parseKind(row.kind),
  };
}

function parseStats(value: unknown): TradeStats {
  const row = asRecord(value);
  const count = (key: string, alt?: string) => {
    const n = asNumber(row[key] ?? (alt ? row[alt] : undefined));
    return n == null ? 0 : Math.max(0, Math.round(n));
  };
  return {
    equityEur: asNumber(row.equity_eur ?? row.equityEur),
    pnlEur: asNumber(row.pnl_eur ?? row.pnlEur),
    winRate: asNumber(row.win_rate ?? row.winRate),
    avgR: asNumber(row.avg_r ?? row.avgR),
    maxDdPct: asNumber(row.max_dd_pct ?? row.maxDdPct),
    nTrades: count("n_trades", "nTrades"),
    nOpen: count("n_open", "nOpen"),
    nWin: count("n_win", "nWin"),
    nPositive: count("n_positive", "nPositive"),
    nLoss: count("n_loss", "nLoss"),
    nTime: count("n_time", "nTime"),
  };
}

function parseCurve(value: unknown): EquityPoint[] {
  if (!Array.isArray(value)) return [];
  const points: EquityPoint[] = [];
  for (const item of value) {
    const row = asRecord(item);
    const t = asString(row.t ?? row.date ?? row.time);
    const eur = asNumber(row.eur ?? row.equity ?? row.value);
    if (!t || eur == null) continue;
    points.push({ t, eur });
  }
  return points.sort((a, b) => a.t.localeCompare(b.t));
}

export function parseTrade(value: unknown): RadarTrade | null {
  if (value == null) return null;
  if (typeof value !== "object" || Array.isArray(value)) return null;
  const row = asRecord(value);
  const history = Array.isArray(row.history)
    ? row.history.map(parsePosition).filter((item): item is TradePosition => item != null)
    : [];
  return {
    capitalEur: asNumber(row.capital_eur ?? row.capitalEur),
    riskPct: asNumber(row.risk_pct ?? row.riskPct),
    updatedAt: asString(row.updated_at ?? row.updatedAt) || null,
    status: asString(row.status),
    signals: Array.isArray(row.signals)
      ? row.signals.map(parseSignal).filter((item): item is TradeSignal => item != null)
      : [],
    pairs: Array.isArray(row.pairs)
      ? row.pairs.map(parseTradePair).filter((item): item is TradePair => item != null)
      : [],
    history,
    stats: parseStats(row.stats),
    statsRetro: parseStats(row.stats_retro ?? row.statsRetro),
    equityCurve: parseCurve(row.equity_curve ?? row.equityCurve),
    equityCurveRetro: parseCurve(row.equity_curve_retro ?? row.equityCurveRetro),
    notes: parseStringList(row.notes),
  };
}

function parseVetoes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => asString(item)).filter(Boolean);
}

export function parseRadar(input: unknown): RadarState | null {
  const row = asRecord(input);
  const updatedAt = asString(row.updated_at ?? row.updatedAt);
  if (!updatedAt) return null;
  const A = parseSide(row.A, "ETH long terme");
  const B = parseSide(row.B, "Bot DCA intelligent", true);
  const market = asRecord(row.market);
  return {
    version: asNumber(row.version) ?? 1,
    updatedAt,
    A,
    B,
    market: {
      btc: asNumber(market.btc),
      eth: asNumber(market.eth),
      fng: asNumber(market.fng),
      regime: asString(market.regime) || null,
      ethRegime: asString(market.eth_regime ?? market.ethRegime) || null,
      etfBtc5: asNumber(market.etf_btc5 ?? market.etfBtc5),
      etfEth5: asNumber(market.etf_eth5 ?? market.etfEth5),
    },
    vetoes: parseVetoes(row.vetoes),
    sources: parseSources(row.sources),
    changed: row.changed === true,
    trade: parseTrade(row.trade),
  };
}

export function parseRadarHistory(input: unknown): RadarHistoryEntry[] {
  if (!Array.isArray(input)) return [];
  const entries: RadarHistoryEntry[] = [];
  for (const item of input) {
    const row = asRecord(item);
    const updatedAt = asString(row.updated_at ?? row.updatedAt);
    if (!updatedAt) continue;
    const A = asRecord(row.A);
    const B = asRecord(row.B);
    entries.push({
      updatedAt,
      A: { light: parseLight(A.light ?? A), label: asString(A.label) },
      B: { light: parseLight(B.light ?? B), label: asString(B.label) },
      coin: asString(row.coin) || null,
      btc: asNumber(row.btc),
      eth: asNumber(row.eth),
      fng: asNumber(row.fng),
      regime: asString(row.regime) || null,
    });
  }
  return entries.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
}


export function isTradeStale(updatedAt: string | null, now = Date.now()): boolean {
  if (!updatedAt) return true;
  const stamp = Date.parse(updatedAt);
  if (Number.isNaN(stamp)) return true;
  return now - stamp > TRADE_STALE_MS;
}

export function pnlPercent(pnl: number | null, capital: number | null): number | null {
  if (pnl == null || capital == null || capital === 0) return null;
  return (pnl / capital) * 100;
}

export function formatSignedEur(value: number | null): string {
  if (value == null) return "—";
  const formatted = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(Math.abs(value));
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `−${formatted}`;
  return formatted;
}

export function formatPctPoints(value: number | null, digits = 1): string {
  if (value == null) return "—";
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(value)} %`;
}

export function formatPrice(value: number | null): string {
  if (value == null) return "—";
  const abs = Math.abs(value);
  const digits = abs >= 1000 ? 1 : abs >= 100 ? 2 : abs >= 1 ? 3 : 6;
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits }).format(value);
}

export function formatLeverage(value: number | null): string {
  if (value == null) return "—";
  return `×${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(value)}`;
}

export function formatR(value: number | null): string {
  if (value == null) return "—";
  const body = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(Math.abs(value));
  if (value > 0) return `+${body} R`;
  if (value < 0) return `−${body} R`;
  return `${body} R`;
}

export function formatCompactUsd(value: number | null): string {
  if (value == null) return "—";
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 1_000_000_000) return `${sign}${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(abs / 1_000_000_000)} Md$`;
  if (abs >= 1_000_000) return `${sign}${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(abs / 1_000_000)} M$`;
  if (abs >= 1_000) return `${sign}${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(abs / 1_000)} k$`;
  return `${sign}${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(abs)} $`;
}

export function formatFunding(value: number | null): string {
  if (value == null) return "—";
  return formatPctPoints(value * 100, 4);
}

export function formatParisDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("fr-FR", {
    timeZone: "Europe/Paris",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function positionsForKind(history: TradePosition[], kind: TradeKind): TradePosition[] {
  return history
    .filter((item) => (item.kind ?? "live") === kind)
    .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.exitDate || "").localeCompare(a.exitDate || ""));
}

export function isRadarStale(updatedAt: string, now = Date.now()): boolean {
  const stamp = Date.parse(updatedAt);
  if (Number.isNaN(stamp)) return true;
  return now - stamp > RADAR_STALE_MS;
}

export function formatParisStamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("fr-FR", {
    timeZone: "Europe/Paris",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatParisDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("fr-FR", {
    timeZone: "Europe/Paris",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function formatUsd(value: number | null): string {
  if (value == null) return "—";
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: value >= 1000 ? 0 : 2 }).format(value)} USDT`;
}

export function formatSignedUsd(value: number | null, suffix = " M$"): string {
  if (value == null) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(Math.abs(value))}${suffix}`;
}

export function fearGreedLabel(value: number | null): string {
  if (value == null) return "—";
  if (value <= 24) return "Extreme Fear";
  if (value <= 49) return "Fear";
  if (value <= 50) return "Neutral";
  if (value <= 74) return "Greed";
  return "Extreme Greed";
}

export function recentHistory(entries: RadarHistoryEntry[], days = 30, now = Date.now()): RadarHistoryEntry[] {
  const cut = now - days * 24 * 60 * 60 * 1000;
  return entries.filter((entry) => {
    const stamp = Date.parse(entry.updatedAt);
    return !Number.isNaN(stamp) && stamp >= cut;
  });
}

async function fetchJson(path: string): Promise<unknown> {
  const url = `${BASE_PATH}${path}?t=${Date.now()}`;
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export async function loadRadar(): Promise<{
  state: RadarState | null;
  history: RadarHistoryEntry[];
  error: "offline" | "empty" | null;
}> {
  try {
    const [rawState, rawHistory] = await Promise.all([
      fetchJson("/data/radar.json"),
      fetchJson("/data/radar-history.json").catch(() => []),
    ]);
    const state = parseRadar(rawState);
    const history = parseRadarHistory(rawHistory);
    if (!state) return { state: null, history, error: "empty" };
    return { state, history, error: null };
  } catch {
    return { state: null, history: [], error: "offline" };
  }
}
