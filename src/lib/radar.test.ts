import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fearGreedLabel,
  formatParisStamp,
  formatParisDateTime,
  isRadarStale,
  isTradeStale,
  parseLight,
  parseRadar,
  parseRadarHistory,
  parseTrade,
  pnlPercent,
  positionsForKind,
  recentHistory,
} from "@/lib/radar";

const sample = {
  version: 1,
  updated_at: "2026-12-06T09:03:19.087854+00:00",
  A: {
    light: "orange",
    label: "🟠 se préparer",
    title: "ETH long terme",
    summary: "ETH a bien baissé, mais pas encore de stabilisation.",
    reasons: [
      { text: "ETH en baisse", value: "1388.83 USDT", source: "OKX", url: "https://www.okx.com/" },
      "Stabilisation 0/5",
    ],
    plan: [{ tranche: 1, amount_eur: 0, trigger: "1/3 tout de suite", done: false }],
  },
  B: {
    light: "red",
    label: "🔴 attendre",
    title: "Bot DCA intelligent",
    coin: "XLM-USDT",
    summary: "Ne pas lancer le bot maintenant.",
    reasons: [{ text: "Régime chute", source: "OKX BTC-USDT" }],
    bot: { pair: "XLM-USDT", budget_eur: 50, settings: [{ name: "Palier", value: "3.0 %" }] },
  },
  market: { btc: 43689.5, eth: 1388.83, fng: 8, regime: "chute", eth_regime: "chute", etf_btc5: -1799, etf_eth5: -364.7 },
  vetoes: ["V1 régime de marché = chute"],
  sources: { okx_candles_btc_eth: "OK", news_CoinDesk: "ÉCHEC: HTTP Error 429" },
  changed: false,
};

describe("radar", () => {
  it("lit un document complet et reste tolérant aux champs facultatifs", () => {
    const state = parseRadar(sample);
    assert.ok(state);
    assert.equal(state?.version, 1);
    assert.equal(state?.A.light, "orange");
    assert.equal(state?.B.light, "red");
    assert.equal(state?.B.coin, "XLM-USDT");
    assert.equal(state?.B.bot?.budgetEur, 50);
    assert.equal(state?.A.reasons.length, 2);
    assert.equal(state?.A.reasons[1].text, "Stabilisation 0/5");
    assert.equal(state?.A.plan[0].amountEur, 0);
    assert.equal(state?.market.etfBtc5, -1799);
    assert.equal(state?.vetoes.length, 1);
    assert.equal(state?.sources.news_CoinDesk.startsWith("ÉCHEC"), true);

    const minimal = parseRadar({ updated_at: "2026-12-06T09:00:00Z", A: { light: "green" }, B: { light: "🟠 se préparer" } });
    assert.ok(minimal);
    assert.equal(minimal?.A.light, "green");
    assert.equal(minimal?.B.light, "orange");
    assert.deepEqual(minimal?.vetoes, []);
    assert.equal(minimal?.A.reasons.length, 0);
    assert.equal(parseRadar({ A: { light: "red" }, B: { light: "red" } }), null);
    assert.equal(parseRadar(sample)?.trade, null);
  });

  it("reconnaît les feux écrits en clair, en français ou avec un emoji", () => {
    assert.equal(parseLight("green"), "green");
    assert.equal(parseLight("vert"), "green");
    assert.equal(parseLight("🟢 acheter"), "green");
    assert.equal(parseLight("🟠 se préparer"), "orange");
    assert.equal(parseLight("🔴 attendre"), "red");
    assert.equal(parseLight("attendre"), "red");
    assert.equal(parseLight(""), null);
    assert.equal(parseLight("bleu"), null);
  });

  it("signale un radar périmé au-delà de 36 h et formate l'heure de Paris", () => {
    const stamp = "2026-12-06T09:03:19.087854+00:00";
    assert.equal(isRadarStale(stamp, Date.parse("2026-12-07T20:03:19Z")), false);
    assert.equal(isRadarStale(stamp, Date.parse("2026-12-07T21:03:20Z")), true);
    assert.equal(isRadarStale("pas-une-date"), true);
    assert.match(formatParisStamp(stamp), /6 décembre 2026/);
    assert.match(formatParisStamp(stamp), /10:03/);
    assert.equal(fearGreedLabel(8), "Extreme Fear");
  });

  it("lit l'historique compact et ne garde que les entrées récentes", () => {
    const history = parseRadarHistory([
      { updated_at: "2026-11-01T08:00:00Z", A: { light: "red", label: "attendre" }, B: { light: "red" }, btc: 1 },
      { updated_at: "2026-12-06T09:03:19Z", A: { light: "orange" }, B: { light: "red" }, coin: "XLM-USDT", regime: "chute" },
      { nope: true },
    ]);
    assert.equal(history.length, 2);
    assert.equal(history[1].A.light, "orange");
    assert.equal(history[1].coin, "XLM-USDT");
    const recent = recentHistory(history, 30, Date.parse("2026-12-06T12:00:00Z"));
    assert.equal(recent.length, 1);
    assert.equal(recent[0].updatedAt, "2026-12-06T09:03:19Z");
  });
});

describe("trades papier", () => {
  const trade = {
    capital_eur: 50,
    risk_pct: 1.5,
    updated_at: "2026-12-06T10:04:05+00:00",
    status: "aucun signal",
    signals: [],
    pairs: [
      {
        pair: "BTC-USDT",
        price: 44592.7,
        trend: "baisse",
        side_allowed: "short",
        why: "pas de rejet d'une zone forte",
        resistances: [{ lo: 44931.41745, hi: 45000, force: 3.0, niveaux: ["VAH veille", "chiffre rond"] }],
        supports: [{ lo: 41540.8, hi: 41540.8, force: 3.0, niveaux: ["swing 1h"] }],
        flow: { book_imbalance: 0.36, taker3h_buy_usdt: 329478211, funding: -0.000021479, confirmed_for: null },
        blocks: [],
      },
    ],
    history: [
      {
        date: "2026-11-13T14:00+00:00",
        pair: "ETH-USDT",
        side: "short",
        side_fr: "vente",
        entry: 1966.32,
        sl: 1994.926845,
        tp: 1894.802889,
        leverage: 1.0,
        result: "gagnant",
        exit: 1894.802889,
        exit_date: "2026-11-14T02:00+00:00",
        pnl_eur: 1.68,
        r: 2.28,
        kind: "retro",
      },
      {
        date: "2026-12-06T11:00+00:00",
        pair: "SOL-USDT",
        side: "long",
        side_fr: "achat",
        entry: 59,
        sl: 58,
        tp: 62,
        leverage: 2,
        result: "ouvert",
        exit: null,
        exit_date: null,
        pnl_eur: 0,
        r: 0,
        kind: "live",
      },
    ],
    stats: { equity_eur: 50.0, pnl_eur: 0.0, win_rate: null, avg_r: null, max_dd_pct: 0.0, n_trades: 0, n_open: 0, n_win: 0, n_positive: 0, n_loss: 0, n_time: 0 },
    stats_retro: { equity_eur: 51.35, pnl_eur: 1.35, win_rate: 45.5, avg_r: 0.19, max_dd_pct: 3.4, n_trades: 11, n_open: 0, n_win: 3, n_positive: 5, n_loss: 6, n_time: 2 },
    equity_curve: [{ t: "2026-12-06T10:04+00:00", eur: 50.0 }],
    equity_curve_retro: [
      { t: "2026-06-09T10:04:06.706000+00:00", eur: 50.0 },
      { t: "2026-11-25T17:00+00:00", eur: 51.35 },
    ],
    notes: ["Papier uniquement, aucun ordre réel."],
  };

  it("lit la section trade et reste tolérant si elle est absente", () => {
    assert.equal(parseTrade(undefined), null);
    assert.equal(parseTrade(null), null);
    const empty = parseTrade({});
    assert.ok(empty);
    assert.equal(empty?.signals.length, 0);
    assert.equal(empty?.stats.nTrades, 0);

    const parsed = parseTrade(trade);
    assert.ok(parsed);
    assert.equal(parsed?.capitalEur, 50);
    assert.equal(parsed?.riskPct, 1.5);
    assert.equal(parsed?.status, "aucun signal");
    assert.equal(parsed?.pairs[0].trend, "baisse");
    assert.equal(parsed?.pairs[0].resistances[0].hi, 45000);
    assert.equal(parsed?.pairs[0].flow?.bookImbalance, 0.36);
    assert.equal(parsed?.statsRetro.equityEur, 51.35);
    assert.equal(parsed?.statsRetro.nTrades, 11);
    assert.equal(parsed?.equityCurveRetro.length, 2);
    assert.equal(parsed?.notes.length, 1);

    const withSignal = parseTrade({
      status: "signal",
      signals: [{ pair: "ETH-USDT", side: "short", side_fr: "vente", entry: 1400, sl: 1420, tp: 1350, leverage: 3, rr: 2, risk_eur: 0.75, liq_estimee: 1300, contracts: 1, reasons: ["rejet d'une résistance"] }],
    });
    assert.equal(withSignal?.signals[0].side, "short");
    assert.equal(withSignal?.signals[0].riskEur, 0.75);
    assert.equal(withSignal?.signals[0].reasons[0], "rejet d'une résistance");

    const state = parseRadar({ ...sample, trade });
    assert.equal(state?.trade?.statsRetro.pnlEur, 1.35);
  });

  it("filtre l'historique, calcule le P&L % et signale un flux périmé après 3 h", () => {
    const parsed = parseTrade(trade)!;
    assert.equal(positionsForKind(parsed.history, "retro").length, 1);
    assert.equal(positionsForKind(parsed.history, "live")[0].result, "ouvert");
    assert.equal(positionsForKind(parsed.history, "retro")[0].date > "2026-11-01", true);
    assert.equal(pnlPercent(1.35, 50), 2.7);
    assert.equal(pnlPercent(0, 50), 0);
    assert.equal(pnlPercent(null, 50), null);
    const stamp = "2026-12-06T10:04:05+00:00";
    assert.equal(isTradeStale(stamp, Date.parse("2026-12-06T13:04:04Z")), false);
    assert.equal(isTradeStale(stamp, Date.parse("2026-12-06T13:04:06Z")), true);
    assert.equal(isTradeStale(null), true);
    assert.match(formatParisDateTime("2026-11-13T14:00+00:00"), /13 nov/);
    assert.match(formatParisDateTime("2026-11-13T14:00+00:00"), /15:00/);
  });
});
