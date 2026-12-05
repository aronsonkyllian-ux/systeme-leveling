"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGame } from "@/components/game-provider";
import { Field, Meter, SystemPanel } from "@/components/system-panel";
import { formatEUR, formatPercent, parseAmount, roundMoney } from "@/lib/format";
import { formatMonth, formatShortDate, monthOf, nowStamp, uid } from "@/lib/dates";
import { cryptoStats } from "@/lib/money";
import {
  athProgress,
  athUpside,
  fetchEthMarket,
  readCachedMarket,
  valuation,
  type EthMarket,
} from "@/lib/eth-price";

function parseNumber(input: string): number | null {
  const cleaned = input.trim().replace(/\s/g, "").replace(",", ".");
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function formatEth(value: number): string {
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 6 }).format(value)} ETH`;
}

function formatStamp(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function CryptoView() {
  const game = useGame();
  const [market, setMarket] = useState<EthMarket | null>(null);
  const [live, setLive] = useState<"loading" | "ok" | "offline">("loading");
  const month = monthOf(game.today);
  const all = game.state.cryptoBuys.filter((item) => !item.deletedAt);
  const monthBuys = all.filter((item) => monthOf(item.date) === month).sort((a, b) => b.date.localeCompare(a.date));
  const total = cryptoStats(all);
  const monthStats = cryptoStats(monthBuys);

  const refresh = useCallback(async () => {
    setLive("loading");
    const fresh = await fetchEthMarket();
    if (fresh) {
      setMarket(fresh);
      setLive("ok");
    } else {
      setMarket((current) => current ?? readCachedMarket());
      setLive("offline");
    }
  }, []);

  useEffect(() => {
    const cached = readCachedMarket();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture initiale du dernier prix connu
    if (cached) setMarket(cached);
    void refresh();
  }, [refresh]);

  const worth = market && total.quantity > 0 ? valuation(total.quantity, total.invested, market.price) : null;
  const atAth = market && total.quantity > 0 ? valuation(total.quantity, total.invested, market.ath) : null;
  const progress = market ? athProgress(market.price, market.ath) : 0;
  const upside = market ? athUpside(market.price, market.ath) : null;

  return (
    <div className="grid gap-4">
      <SystemPanel
        kicker="crypto · ethereum"
        title={`Achats de ${formatMonth(month)}`}
        action={<Button variant="outline" className="h-11" onClick={() => void refresh()} disabled={live === "loading"}>Actualiser</Button>}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="sys-stat">
            <p className="sys-kicker">Investi ce mois</p>
            <p className="font-mono text-xl">{formatEUR(monthStats.invested)}</p>
            <p className="text-xs text-sys-dim">{formatEth(monthStats.quantity)}</p>
          </div>
          <div className="sys-stat">
            <p className="sys-kicker">Total investi</p>
            <p className="font-mono text-xl">{formatEUR(total.invested)}</p>
            <p className="text-xs text-sys-dim">{formatEth(total.quantity)}</p>
          </div>
          <div className="sys-stat">
            <p className="sys-kicker">Prix moyen d&apos;achat</p>
            <p className="font-mono text-xl">{total.averagePrice == null ? "—" : formatEUR(total.averagePrice)}</p>
            <p className="text-xs text-sys-dim">{total.count} achat{total.count > 1 ? "s" : ""}</p>
          </div>
          <div className="sys-stat">
            <p className="sys-kicker">Valeur actuelle</p>
            <p className="font-mono text-xl">{worth ? formatEUR(worth.value) : "—"}</p>
            {worth ? (
              <p className={`text-xs ${worth.gain >= 0 ? "text-sys-cyan" : "text-sys-danger"}`}>
                {worth.gain >= 0 ? "+" : "−"}{formatEUR(Math.abs(worth.gain))}
                {worth.gainPct != null ? ` (${worth.gain >= 0 ? "+" : "−"}${formatPercent(Math.abs(worth.gainPct))})` : ""}
              </p>
            ) : (
              <p className="text-xs text-sys-dim">Prix indisponible</p>
            )}
          </div>
        </div>
        <p className="mt-3 text-xs leading-5 text-sys-dim">
          Ces achats comptent dans le budget du mois comme de l&apos;investissement, jamais comme une dépense inutile.
          {monthStats.fees > 0 ? ` Frais du mois : ${formatEUR(monthStats.fees)}.` : ""}
        </p>
      </SystemPanel>

      <SystemPanel kicker="objectif de vente" title="Vendre au plus haut historique">
        {market ? (
          <>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-mono text-xl">{formatEUR(market.price)}</p>
              <p className="font-mono text-sm text-sys-dim">ATH {formatEUR(market.ath)}</p>
            </div>
            <div className="mt-2">
              <Meter value={progress} max={1} label="Prix actuel par rapport au plus haut historique" />
            </div>
            <p className="mt-1 font-mono text-xs text-sys-dim">
              {Math.floor(progress * 100)} % du plus haut{upside != null && upside > 0 ? ` · il faut encore +${formatPercent(upside)}` : " · plus haut atteint"}
              {market.athDate ? ` · record du ${new Date(market.athDate).toLocaleDateString("fr-FR")}` : ""}
            </p>
            {atAth ? (
              <p className="mt-3 text-sm leading-6 text-sys-dim">
                Si l&apos;ETH retrouve son plus haut, tes {formatEth(total.quantity)} vaudraient{" "}
                <strong className="text-white">{formatEUR(atAth.value)}</strong>, soit{" "}
                {atAth.gain >= 0 ? "+" : "−"}{formatEUR(Math.abs(atAth.gain))} par rapport à ce que tu as investi.
              </p>
            ) : null}
            <p className="mt-2 text-xs text-sys-dim">
              {live === "ok"
                ? `Prix CoinGecko du ${formatStamp(market.fetchedAt)}.`
                : live === "loading"
                  ? "Mise à jour du prix…"
                  : `Hors ligne ou service indisponible : dernier prix connu, ${formatStamp(market.fetchedAt)}.`}
            </p>
          </>
        ) : (
          <p className="text-sm leading-6 text-sys-dim">
            {live === "loading"
              ? "Chargement du prix de l'ETH…"
              : "Le prix de l'ETH n'est pas disponible pour l'instant (hors ligne ?). Tes achats restent enregistrés, le suivi de valeur reviendra avec la connexion."}
          </p>
        )}
      </SystemPanel>

      <BuyForm today={game.today} />

      <SystemPanel kicker="journal" title={`Achats de ${formatMonth(month)}`}>
        {monthBuys.length === 0 ? <p className="text-sm text-sys-dim">Aucun achat d&apos;ETH ce mois.</p> : null}
        {monthBuys.map((row) => (
          <div key={row.id} className="sys-row">
            <div className="min-w-0 flex-1">
              <p className="font-medium">
                {formatEUR(row.amountEur)} · {formatEth(row.quantity)}
              </p>
              <p className="text-xs text-sys-dim">
                {formatShortDate(row.date)} · {formatEUR(row.amountEur / row.quantity)} l&apos;ETH
                {row.fee ? ` · frais ${formatEUR(row.fee)}` : ""}
                {row.note ? ` · ${row.note}` : ""}
              </p>
            </div>
            <Button variant="ghost" className="h-11" onClick={() => game.deleteCrypto(row.id)}>Retirer</Button>
          </div>
        ))}
        {all.length > monthBuys.length ? (
          <p className="mt-3 text-xs text-sys-dim">{all.length - monthBuys.length} achat(s) des mois précédents sont comptés dans les totaux.</p>
        ) : null}
      </SystemPanel>
    </div>
  );
}

function BuyForm({ today }: { today: string }) {
  const game = useGame();
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [fee, setFee] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  function submit() {
    const eur = parseAmount(amount);
    if (eur == null || eur <= 0) {
      setError("Indique le montant dépensé en euros.");
      return;
    }
    const fees = fee.trim() ? parseAmount(fee) : null;
    if (fee.trim() && fees == null) {
      setError("Frais invalides.");
      return;
    }
    let eth = parseNumber(quantity);
    const unit = parseNumber(price);
    if (eth == null && unit != null) eth = (eur - (fees ?? 0)) / unit;
    if (eth == null || eth <= 0) {
      setError("Indique la quantité d'ETH reçue, ou le prix de l'ETH au moment de l'achat.");
      return;
    }
    game.saveCrypto({
      id: uid(),
      asset: "ETH",
      date,
      amountEur: eur,
      quantity: Math.round(eth * 1e8) / 1e8,
      fee: fees && fees > 0 ? roundMoney(fees) : null,
      note: note.trim(),
      updatedAt: nowStamp(),
      deletedAt: null,
    });
    setAmount("");
    setQuantity("");
    setPrice("");
    setFee("");
    setNote("");
    setError("");
  }

  return (
    <SystemPanel kicker="nouvel achat" title="J'ai acheté de l'ETH">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date"><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
        <Field label="Montant dépensé (€)" hint="Frais compris"><Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="50" /></Field>
        <Field label="Quantité d'ETH reçue"><Input inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="0,0385" /></Field>
        <Field label="ou prix de l'ETH (€)" hint="Facultatif : calcule la quantité si elle est vide"><Input inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="1300" /></Field>
        <Field label="Frais (€)" hint="Facultatif"><Input inputMode="decimal" value={fee} onChange={(event) => setFee(event.target.value)} placeholder="0,50" /></Field>
        <Field label="Note"><Input value={note} onChange={(event) => setNote(event.target.value)} placeholder="OKX DCA, achat mensuel…" /></Field>
      </div>
      {error ? <p className="mt-2 text-sm text-sys-danger">{error}</p> : null}
      <Button className="mt-3 h-11" onClick={submit}>Enregistrer l&apos;achat</Button>
    </SystemPanel>
  );
}
