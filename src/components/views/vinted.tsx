"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DaySwitch } from "@/components/day-switch";
import { QuestForm } from "@/components/quest-form";
import { useGame } from "@/components/game-provider";
import { useGo } from "@/components/go-context";
import { Field, SystemPanel } from "@/components/system-panel";
import { formatEUR, parseAmount } from "@/lib/format";
import { formatShortDate, monthOf, nowStamp, uid } from "@/lib/dates";
import { isQuestDoneOn, questsFor } from "@/lib/game";
import type { Quest } from "@/lib/types";

export function VintedView() {
  const game = useGame();
  const go = useGo();
  const quests = questsFor(game.state, "vinted", "daily");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Quest | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const month = monthOf(game.viewDate);
  const rows = game.state.earnings
    .filter((item) => !item.deletedAt && item.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date));
  const monthTotal = rows.reduce((sum, item) => sum + item.amount, 0);
  const dayTotal = rows.filter((item) => item.date === game.viewDate).reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="grid gap-4">
      <SystemPanel
        kicker="business vinted"
        title="La boutique"
        action={<Button className="h-11" onClick={() => setCreating(true)}>Ajouter une quête</Button>}
      >
        <DaySwitch />
        <p className="mt-3 text-sm leading-6 text-sys-dim">
          Publier, remonter, répondre, expédier. Les gains du jour rejoignent les revenus du mois dans Argent.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="border border-cyan-200/30 p-3">
            <p className="sys-kicker">Aujourd&apos;hui</p>
            <p className="font-mono text-2xl">{formatEUR(dayTotal)}</p>
          </div>
          <div className="border border-cyan-200/30 p-3">
            <p className="sys-kicker">Mois</p>
            <p className="font-mono text-2xl">{formatEUR(monthTotal)}</p>
          </div>
        </div>
      </SystemPanel>

      <SystemPanel kicker="quêtes du jour" title="À faire">
        {quests.map((quest) => {
          const done = isQuestDoneOn(game.state, quest, game.viewDate);
          return (
            <div key={quest.id} className="sys-row">
              <button
                type="button"
                className="sys-check"
                aria-pressed={done}
                onClick={() => (done ? game.uncomplete(quest.id) : game.complete(quest.id))}
              >
                {done ? "✓" : ""}
              </button>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{quest.title}</p>
                <p className="text-xs text-sys-dim">{quest.description}</p>
              </div>
              <Button variant="ghost" className="h-11" onClick={() => setEditing(quest)}>Modifier</Button>
            </div>
          );
        })}
      </SystemPanel>

      <SystemPanel kicker="gains du jour" title="Encaissements">
        <div className="grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
          <Field label="Montant">
            <Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0,00" />
          </Field>
          <Field label="Note">
            <Input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Veste, lot, 0 vente…" />
          </Field>
          <Button
            className="h-11"
            onClick={() => {
              const parsed = parseAmount(amount);
              if (parsed == null) {
                setError("Montant invalide. Mets 0 s'il n'y a rien eu.");
                return;
              }
              setError("");
              game.saveEarning({
                id: uid(),
                source: "vinted",
                date: game.viewDate,
                amount: parsed,
                note: note.trim(),
                updatedAt: nowStamp(),
                deletedAt: null,
              });
              setAmount("");
              setNote("");
            }}
          >
            Enregistrer
          </Button>
        </div>
        {error ? <p className="mt-2 text-sm text-sys-danger">{error}</p> : null}
        {rows.length === 0 ? <p className="mt-4 text-sm text-sys-dim">Aucun gain ce mois.</p> : null}
        {rows.map((row) => (
          <div key={row.id} className="sys-row">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{formatEUR(row.amount)}</p>
              <p className="text-xs text-sys-dim">{formatShortDate(row.date)} {row.note ? `· ${row.note}` : ""}</p>
            </div>
            <Button variant="ghost" className="h-11" onClick={() => game.deleteEarning(row.id)}>Retirer</Button>
          </div>
        ))}
        <Button variant="outline" className="mt-3 h-11" onClick={() => go("/argent")}>
          Voir dans Argent
        </Button>
      </SystemPanel>
      {creating ? (
        <QuestForm open onOpenChange={setCreating} preset={{ module: "vinted", kind: "daily", stat: "richesse", xp: 14 }} />
      ) : null}
      {editing ? <QuestForm key={editing.id} open onOpenChange={() => setEditing(null)} initial={editing} /> : null}
    </div>
  );
}
