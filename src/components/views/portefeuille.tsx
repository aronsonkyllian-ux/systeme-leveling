"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { Empty, Field, Segmented, euro, parseEuro } from "@/components/kit";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { nowStamp, uid } from "@/lib/dates";
import { alive, softDeleteById, upsertById } from "@/lib/finance";
import {
  evaluatePortfolio,
  fetchLiveQuotes,
  loadCachedQuotes,
  type EvaluatedHolding,
  type Quote,
} from "@/lib/quotes";
import type { Holding, HoldingKind } from "@/lib/types";

function formatQty(qty: number): string {
  if (qty >= 1) return qty.toLocaleString("fr-FR", { maximumFractionDigits: 3 });
  return qty.toLocaleString("fr-FR", { maximumFractionDigits: 5 });
}

function formatSignedEuro(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return sign + euro(Math.abs(value), 2);
}

function formatSignedPct(value: number | null): string {
  if (value == null) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return sign + Math.abs(value).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " %";
}

function formatTime(iso: string | null): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function parseFlexibleNumber(raw: string): number | null {
  const clean = raw.trim().replace(/\s+/g, "").replace(",", ".");
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function PortefeuilleView() {
  const app = useFinance();
  const holdings = useMemo(() => alive(app.state.holdings ?? []), [app.state.holdings]);
  const [quotes, setQuotes] = useState<Record<string, Quote>>(() => loadCachedQuotes()?.quotes ?? {});
  const [updatedAt, setUpdatedAt] = useState<string | null>(() => loadCachedQuotes()?.updatedAt ?? null);
  const [loading, setLoading] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Holding | null>(null);

  const tickerKey = useMemo(
    () => holdings.map((h) => h.kind + ":" + h.ticker.toUpperCase()).sort().join("|"),
    [holdings],
  );

  const refresh = useCallback(async () => {
    if (holdings.length === 0) return;
    setLoading(true);
    try {
      const result = await fetchLiveQuotes(holdings);
      if (result) {
        setQuotes(result.quotes);
        setUpdatedAt(result.updatedAt);
      }
    } finally {
      setLoading(false);
    }
  }, [holdings]);

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickerKey]);

  const summary = useMemo(() => evaluatePortfolio(holdings, quotes), [holdings, quotes]);
  const hasAnyLive = summary.rows.some((r) => r.hasLivePrice);
  const positive = summary.pnlEur >= 0;

  function openNew() {
    setEditing(null);
    setSheetOpen(true);
  }

  function openEdit(holding: Holding) {
    setEditing(holding);
    setSheetOpen(true);
  }

  return (
    <>
      {/* Hero flottant directement sur le fond noir OLED */}
      <section className="pt-2">
        <div className="flex items-center justify-between gap-2">
          <p className="kicker text-cyan-300/80">Portefeuille</p>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-[#8b95a7] transition hover:bg-white/[0.07] hover:text-[#f8fafc]"
            onClick={() => void refresh()}
            disabled={loading}
            aria-label="Actualiser les cours"
          >
            <RefreshCw className={"size-3 " + (loading ? "animate-spin text-cyan-300" : "")} />
            <span className="tabular-nums">
              {loading ? "Mise à jour…" : updatedAt ? "Cours · " + formatTime(updatedAt) : "Actualiser"}
            </span>
          </button>
        </div>

        <p className="hero-number mt-1.5 text-[#f8fafc] tabular-nums">{euro(summary.currentValueEur, 2)}</p>

        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          {hasAnyLive ? (
            <span
              className={
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums " +
                (positive
                  ? "bg-emerald-400/12 text-emerald-300 ring-1 ring-emerald-400/20"
                  : "bg-rose-400/12 text-rose-300 ring-1 ring-rose-400/20")
              }
            >
              {formatSignedEuro(summary.pnlEur)} · {formatSignedPct(summary.pnlPct)}
            </span>
          ) : null}
          <span className="text-xs text-[#8b95a7] tabular-nums">Investi · {euro(summary.investedEur, 2)}</span>
        </div>

        {/* Barre de répartition ultra fine Actions vs Crypto */}
        {summary.currentValueEur > 0 ? (
          <div className="mt-5">
            <div className="flex h-1.5 w-full gap-[2px] overflow-hidden rounded-full bg-white/[0.07]">
              {summary.stocksSharePct > 0 ? (
                <div
                  className="h-full rounded-l-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-500"
                  style={{ width: summary.stocksSharePct + "%" }}
                />
              ) : null}
              {summary.cryptoSharePct > 0 ? (
                <div
                  className="h-full rounded-r-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-500"
                  style={{ width: summary.cryptoSharePct + "%" }}
                />
              ) : null}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-[#8b95a7] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-cyan-400" />
                Actions · {summary.stocksSharePct.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                Crypto · {summary.cryptoSharePct.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %
              </span>
            </div>
          </div>
        ) : null}
      </section>

      {/* Section Actions · Trade Republic */}
      <section>
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <div>
            <p className="kicker">Actions · Trade Republic</p>
            <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#f8fafc] tabular-nums">
              {euro(summary.stocksValueEur, 2)}
            </h2>
          </div>
          {summary.stocksPnlPct != null ? (
            <span
              className={
                "text-xs font-semibold tabular-nums " +
                (summary.stocksPnlEur >= 0 ? "text-emerald-300" : "text-rose-300")
              }
            >
              {formatSignedEuro(summary.stocksPnlEur)} ({formatSignedPct(summary.stocksPnlPct)})
            </span>
          ) : null}
        </div>

        {summary.stocks.length === 0 ? (
          <Empty>Aucune action suivie.</Empty>
        ) : (
          <ul className="hairline-list">
            {summary.stocks.map((row) => (
              <HoldingRow key={row.holding.id} row={row} onSelect={openEdit} />
            ))}
          </ul>
        )}
      </section>

      {/* Section Crypto · OKX */}
      <section>
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <div>
            <p className="kicker">Crypto · OKX</p>
            <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#f8fafc] tabular-nums">
              {euro(summary.cryptoValueEur, 2)}
            </h2>
          </div>
          {summary.cryptoPnlPct != null ? (
            <span
              className={
                "text-xs font-semibold tabular-nums " +
                (summary.cryptoPnlEur >= 0 ? "text-emerald-300" : "text-rose-300")
              }
            >
              {formatSignedEuro(summary.cryptoPnlEur)} ({formatSignedPct(summary.cryptoPnlPct)})
            </span>
          ) : null}
        </div>

        {summary.cryptos.length === 0 ? (
          <Empty>Aucune crypto suivie.</Empty>
        ) : (
          <ul className="hairline-list">
            {summary.cryptos.map((row) => (
              <HoldingRow key={row.holding.id} row={row} onSelect={openEdit} />
            ))}
          </ul>
        )}
      </section>

      {/* Bouton pilule d'ajout */}
      <div className="flex justify-center pt-1">
        <button type="button" className="add-btn px-6" onClick={openNew}>
          <Plus className="size-4" /> Position
        </button>
      </div>

      {/* Tiroir d'ajout / modification de position */}
      <HoldingSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        initial={editing}
        onSaved={() => void refresh()}
      />
    </>
  );
}

function HoldingRow({ row, onSelect }: { row: EvaluatedHolding; onSelect: (h: Holding) => void }) {
  const { holding } = row;
  const isCrypto = holding.kind === "crypto";
  const positive = row.pnlEur >= 0;

  return (
    <li>
      <button
        type="button"
        className="flex w-full items-center gap-3 py-3 text-left transition active:opacity-75"
        onClick={() => onSelect(holding)}
      >
        <span
          className={
            "grid h-9 w-12 shrink-0 place-items-center rounded-xl border text-[11px] font-bold tracking-wider " +
            (isCrypto
              ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-200"
              : "border-cyan-400/20 bg-cyan-400/10 text-cyan-200")
          }
        >
          {holding.ticker}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-[#f8fafc]">{holding.name}</p>
          <p className="truncate text-xs text-[#8b95a7] tabular-nums">
            {formatQty(holding.quantity)} ×{" "}
            {row.livePriceEur != null ? euro(row.livePriceEur, 2) : "PRU " + euro(holding.avgPriceEur, 2)}
          </p>
        </div>

        <div className="shrink-0 text-right tabular-nums">
          <p className="text-sm font-semibold text-[#f8fafc]">{euro(row.currentValueEur, 2)}</p>
          <p
            className={
              "text-xs font-medium " +
              (!row.hasLivePrice ? "text-[#8b95a7]" : positive ? "text-emerald-300" : "text-rose-300")
            }
          >
            {row.hasLivePrice ? formatSignedPct(row.pnlPct) : "Investi " + euro(row.investedEur, 0)}
          </p>
        </div>
      </button>
    </li>
  );
}

function HoldingSheet({
  open,
  onOpenChange,
  initial,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: Holding | null;
  onSaved: () => void;
}) {
  const app = useFinance();
  const [kind, setKind] = useState<HoldingKind>("stock");
  const [ticker, setTicker] = useState("");
  const [name, setName] = useState("");
  const [account, setAccount] = useState("Trade Republic");
  const [quantity, setQuantity] = useState("");
  const [invested, setInvested] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setKind(initial.kind);
      setTicker(initial.ticker);
      setName(initial.name);
      setAccount(initial.account);
      setQuantity(String(initial.quantity).replace(".", ","));
      const total = Math.round(initial.quantity * initial.avgPriceEur * 100) / 100;
      setInvested(String(total).replace(".", ","));
    } else {
      setKind("stock");
      setTicker("");
      setName("");
      setAccount("Trade Republic");
      setQuantity("");
      setInvested("");
    }
    setError("");
  }, [open, initial]);

  function onKindChange(next: HoldingKind) {
    setKind(next);
    if (!initial) setAccount(next === "crypto" ? "OKX" : "Trade Republic");
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const cleanTicker = ticker.trim().toUpperCase();
    const cleanName = name.trim() || cleanTicker;
    const qty = parseFlexibleNumber(quantity);
    const totalEur = parseEuro(invested);
    if (!cleanTicker || !/^[A-Z0-9.=^-]{1,15}$/.test(cleanTicker)) return setError("Ticker invalide (ex. ASC, ETH).");
    if (qty == null) return setError("Quantité invalide.");
    if (totalEur == null || totalEur <= 0) return setError("Montant investi invalide.");

    const avgPriceEur = Math.round((totalEur / qty) * 10000) / 10000;
    const now = nowStamp();
    const record: Holding = {
      id: initial?.id ?? "holding-" + uid(),
      ticker: cleanTicker,
      name: cleanName,
      kind,
      account: account.trim() || (kind === "crypto" ? "OKX" : "Trade Republic"),
      quantity: Math.round(qty * 1e8) / 1e8,
      avgPriceEur,
      boughtOn: initial?.boughtOn ?? app.today,
      updatedAt: now,
      deletedAt: null,
    };
    app.update(
      (state) => ({ ...state, holdings: upsertById(state.holdings ?? [], record) }),
      initial ? "Position modifiée" : "Position ajoutée",
      record.ticker,
    );
    onOpenChange(false);
    onSaved();
  }

  function remove() {
    if (!initial) return;
    app.update(
      (state) => ({ ...state, holdings: softDeleteById(state.holdings ?? [], initial.id, nowStamp()) }),
      "Position supprimée",
      initial.ticker,
    );
    onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="sheet-glass pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <SheetHeader>
          <SheetTitle className="text-[#f8fafc]">{initial ? "Modifier " + initial.ticker : "Nouvelle position"}</SheetTitle>
        </SheetHeader>
        <form className="mt-2 grid gap-3.5 px-4" onSubmit={submit}>
          <Segmented
            label="Type"
            value={kind}
            onChange={onKindChange}
            options={[
              { value: "stock", label: "Action · Trade Republic" },
              { value: "crypto", label: "Crypto · OKX" },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Ticker">
              <input
                className="glass-input uppercase"
                value={ticker}
                onChange={(e) => setTicker(e.target.value)}
                placeholder={kind === "crypto" ? "ETH, BTC…" : "ASC, AAPL…"}
              />
            </Field>
            <Field label="Plateforme">
              <input className="glass-input" value={account} onChange={(e) => setAccount(e.target.value)} />
            </Field>
          </div>
          <Field label="Nom">
            <input
              className="glass-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={kind === "crypto" ? "Ethereum" : "Ardmore Shipping"}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantité">
              <input
                className="glass-input tabular-nums"
                inputMode="decimal"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="1,715"
              />
            </Field>
            <Field label="Montant investi (€)" hint="Frais inclus">
              <input
                className="glass-input tabular-nums"
                inputMode="decimal"
                value={invested}
                onChange={(e) => setInvested(e.target.value)}
                placeholder="30"
              />
            </Field>
          </div>
          {error ? <p className="text-xs text-rose-300">{error}</p> : null}
          <div className="flex gap-2 pt-1">
            <button type="submit" className="add-btn flex-1">
              Enregistrer
            </button>
            {initial ? (
              <button type="button" className="ghost-btn px-3 text-rose-300" aria-label="Supprimer" onClick={remove}>
                <Trash2 className="size-4" />
              </button>
            ) : null}
            <button type="button" className="ghost-btn" onClick={() => onOpenChange(false)}>
              Annuler
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
