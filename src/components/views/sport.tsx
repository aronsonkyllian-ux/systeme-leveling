"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DaySwitch } from "@/components/day-switch";
import { QuestForm } from "@/components/quest-form";
import { useGame } from "@/components/game-provider";
import { SystemPanel } from "@/components/system-panel";
import { completionOn, isQuestDoneOn, questsFor } from "@/lib/game";
import type { Quest } from "@/lib/types";

export function SportView() {
  const game = useGame();
  const quests = questsFor(game.state, "sport", "daily");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Quest | null>(null);
  const reps = quests.filter((quest) => quest.track !== "check");
  const checks = quests.filter((quest) => quest.track === "check");

  return (
    <div className="grid gap-4">
      <SystemPanel
        kicker="entraînement"
        title="Séance courte"
        action={<Button className="h-11" onClick={() => setCreating(true)}>Ajouter</Button>}
      >
        <DaySwitch />
        <p className="mt-3 text-sm leading-6 text-sys-dim">
          Haltères de 5 kg et chaise romaine. Quelques séries, pas une séance de salle. Valide, puis relève
          l&apos;objectif quand c&apos;est devenu facile.
        </p>
      </SystemPanel>
      {reps.map((quest) => (
        <Exercise key={`${quest.id}-${game.viewDate}-${quest.target}`} quest={quest} onEdit={() => setEditing(quest)} />
      ))}
      {checks.length > 0 ? (
        <SystemPanel kicker="validation" title="À cocher">
          {checks.map((quest) => {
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

function Exercise({ quest, onEdit }: { quest: Quest; onEdit: () => void }) {
  const game = useGame();
  const done = completionOn(game.state, quest.id, game.viewDate);
  const [reps, setReps] = useState(done?.value ?? quest.target ?? 1);

  return (
    <SystemPanel kicker={quest.stat === "endurance" ? "endurance" : "force"} title={quest.title} action={<Button variant="ghost" className="h-11" onClick={onEdit}>Modifier</Button>}>
      <p className="text-sm text-sys-dim">{quest.description}</p>
      <p className="mt-2 font-mono text-sm text-sys-cyan">
        Objectif {quest.target ?? "—"} {quest.unit ?? ""}
      </p>
      <div className="mt-4 flex items-center gap-2">
        <Button type="button" variant="outline" className="h-11 w-11" onClick={() => setReps((value) => Math.max(0, value - (quest.increment || 1)))} aria-label="Diminuer">
          −
        </Button>
        <input
          className="sys-select h-11 w-24 border text-center font-mono text-lg"
          inputMode="numeric"
          value={reps}
          onChange={(event) => setReps(Math.max(0, Number(event.target.value) || 0))}
          aria-label={`Valeur pour ${quest.title}`}
        />
        <Button type="button" variant="outline" className="h-11 w-11" onClick={() => setReps((value) => value + (quest.increment || 1))} aria-label="Augmenter">
          +
        </Button>
        <span className="text-sm text-sys-dim">{quest.unit}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {done ? (
          <Button variant="outline" className="h-11" onClick={() => game.uncomplete(quest.id)}>
            Annuler la validation
          </Button>
        ) : (
          <Button className="h-11" onClick={() => game.complete(quest.id, reps)}>
            Valider {reps} {quest.unit}
          </Button>
        )}
        {quest.progressive ? (
          <Button variant="secondary" className="h-11" onClick={() => game.raiseTarget(quest.id)}>
            Progresser
          </Button>
        ) : null}
      </div>
    </SystemPanel>
  );
}
