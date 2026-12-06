import { BASE_PATH } from "@/lib/routes";

export const RADAR_STALE_MS = 36 * 60 * 60 * 1000;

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
