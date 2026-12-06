import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fearGreedLabel,
  formatParisStamp,
  isRadarStale,
  parseLight,
  parseRadar,
  parseRadarHistory,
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
