"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DaySwitch } from "@/components/day-switch";
import { QuestForm } from "@/components/quest-form";
import { useGame } from "@/components/game-provider";
import { QuestIcon } from "@/components/section-icons";
import { SystemPanel } from "@/components/system-panel";
import { formatShortDate } from "@/lib/dates";
import { completionOn, isQuestDoneOn, missedSessionDays, sportBlocks, questsFor } from "@/lib/game";
import { SESSION_PENALTY_XP, type Quest } from "@/lib/types";

export function SportView() {
  const game = useGame();
  const blocks = sportBlocks(game.state);
  const checks = questsFor(game.state, "sport", "daily").filter((quest) => quest.track === "check");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Quest | null>(null);
  const done = blocks.length > 0 && blocks.every((quest) => isQuestDoneOn(game.state, quest, game.viewDate));
  const missed = missedSessionDays(game.state, game.today).slice(-10).reverse();

  return (
    <div className="grid gap-4">
      <SystemPanel
        kicker="entraînement"
        title="Séance du jour"
        action={<Button variant="outline" className="h-11" onClick={() => setCreating(true)}>Ajouter un bloc</Button>}
      >
        <DaySwitch />
        <p className="mt-3 text-sm leading-6 text-sys-dim">
          Quatre blocs : pompes, abdos, jambes, étirements. Chaque chiffre est le <strong className="text-white">total de la
          journée</strong> : tu peux le faire d&apos;un coup ou en plusieurs fois. Haltères de 5 kg et chaise romaine à
          disposition. Une seule validation pour toute la séance.
        </p>
      </SystemPanel>

      <Session
        key={`${game.viewDate}-${done}-${blocks.map((quest) => `${quest.id}:${quest.target}`).join("|")}`}
        blocks={blocks}
        done={done}
        onEdit={setEditing}
      />

      {checks.length > 0 ? (
        <SystemPanel kicker="récupération" title="À cocher">
          {checks.map((quest) => {
            const ticked = isQuestDoneOn(game.state, quest, game.viewDate);
            return (
              <div key={quest.id} className="sys-row">
                <button
                  type="button"
                  className="sys-check"
                  aria-pressed={ticked}
                  onClick={() => (ticked ? game.uncomplete(quest.id) : game.complete(quest.id))}
                >
                  {ticked ? "✓" : ""}
                </button>
                <QuestIcon quest={quest} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{quest.title}</p>
                  <p className="text-xs text-sys-dim">{quest.description}</p>
                </div>
                <Button variant="ghost" className="h-11" onClick={() => setEditing(quest)}>Modifier</Button>
              </div>
            );
          })}
        </SystemPanel>
      ) : null}

      {missed.length > 0 ? (
        <details className="sys-panel">
          <summary className="cursor-pointer text-sm text-sys-dim">Journal des points ({missed.length})</summary>
          <ul className="mt-3 grid gap-1 text-sm">
            {missed.map((day) => (
              <li key={day} className="flex justify-between gap-3 font-mono text-xs text-sys-dim">
                <span>Séance du {formatShortDate(day)}</span>
                <span>−{SESSION_PENALTY_XP} XP</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {creating ? (
        <QuestForm
          open
          onOpenChange={setCreating}
          preset={{ module: "sport", kind: "daily", track: "reps", stat: "force", unit: "répétitions", required: true, progressive: true, increment: 2, target: 8, xp: 16 }}
        />
      ) : null}
      {editing ? <QuestForm key={editing.id} open onOpenChange={() => setEditing(null)} initial={editing} /> : null}
    </div>
  );
}

function Session({ blocks, done, onEdit }: { blocks: Quest[]; done: boolean; onEdit: (quest: Quest) => void }) {
  const game = useGame();
  const [values, setValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      blocks.map((quest) => [quest.id, completionOn(game.state, quest.id, game.viewDate)?.value ?? quest.target ?? 1]),
    ),
  );
  const set = (id: string, next: number) => setValues((current) => ({ ...current, [id]: Math.max(0, next) }));

  return (
    <SystemPanel kicker={done ? "séance validée" : "à faire aujourd'hui"} title="Tes quatre blocs" tone={done ? "gold" : "default"} className={done ? "sys-panel-done" : undefined}>
      <div className="grid gap-4">
        {blocks.map((quest) => (
          <div key={quest.id} className="sys-row items-start">
            <QuestIcon quest={quest} />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{quest.title}</p>
                  <p className="font-mono text-xs text-sys-cyan">
                    Objectif {quest.target ?? "—"} {quest.unit ?? ""}
                  </p>
                </div>
                <Button variant="ghost" className="h-9" onClick={() => onEdit(quest)}>Modifier</Button>
              </div>
              <p className="mt-1 text-xs text-sys-dim">{quest.description}</p>
              <div className="mt-3 flex items-center gap-2">
                <Button type="button" variant="outline" className="h-11 w-11" disabled={done} onClick={() => set(quest.id, (values[quest.id] ?? 0) - (quest.increment || 1))} aria-label={`Diminuer ${quest.title}`}>
                  −
                </Button>
                <input
                  className="sys-select h-11 w-20 border text-center font-mono text-lg"
                  inputMode="numeric"
                  disabled={done}
                  value={values[quest.id] ?? 0}
                  onChange={(event) => set(quest.id, Number(event.target.value) || 0)}
                  aria-label={`Total du jour pour ${quest.title}`}
                />
                <Button type="button" variant="outline" className="h-11 w-11" disabled={done} onClick={() => set(quest.id, (values[quest.id] ?? 0) + (quest.increment || 1))} aria-label={`Augmenter ${quest.title}`}>
                  +
                </Button>
                <span className="text-sm text-sys-dim">{quest.unit}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {done ? (
          <Button variant="outline" className="h-12" onClick={game.cancelSession}>
            Annuler la validation
          </Button>
        ) : (
          <Button className="h-12 flex-1" onClick={() => game.validateSession(values)}>
            Valider la séance du jour
          </Button>
        )}
        <Button variant="secondary" className="h-12" onClick={game.raiseSessionTargets}>
          Relever les objectifs
        </Button>
      </div>
    </SystemPanel>
  );
}
