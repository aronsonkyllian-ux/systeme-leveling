"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DaySwitch } from "@/components/day-switch";
import { QuestForm } from "@/components/quest-form";
import { useGame } from "@/components/game-provider";
import { QuestIcon } from "@/components/section-icons";
import { useGo } from "@/components/go-context";
import { EmptyLine, SystemPanel } from "@/components/system-panel";
import { isQuestDoneOn, questsFor } from "@/lib/game";
import { ID, MODULE_LABELS, type ModuleId, type Quest } from "@/lib/types";

const GROUPS: ModuleId[] = ["sport", "routine", "podcast", "argent", "vinted", "custom"];

export function QuetesView() {
  const game = useGame();
  const go = useGo();
  const [editing, setEditing] = useState<Quest | null>(null);
  const [creating, setCreating] = useState(false);
  const quests = game.state.quests.filter((quest) => !quest.deletedAt && !quest.archived && quest.kind === "daily");

  function toggle(quest: Quest) {
    if (quest.track === "minutes") {
      go("/podcast");
      return;
    }
    if (quest.id === ID.podcast && !isQuestDoneOn(game.state, quest, game.viewDate)) {
      go("/podcast");
      return;
    }
    if (isQuestDoneOn(game.state, quest, game.viewDate)) game.uncomplete(quest.id);
    else game.complete(quest.id, quest.track === "reps" ? quest.target : null);
  }

  return (
    <div className="grid gap-4">
      <SystemPanel
        kicker="quête quotidienne"
        title="Tableau du jour"
        action={
          <Button className="h-11" onClick={() => setCreating(true)}>
            Ajouter
          </Button>
        }
      >
        <DaySwitch />
        <p className="mt-3 text-sm text-sys-dim">
          {game.derived.requiredDone}/{game.derived.requiredTotal} quêtes obligatoires. Tu peux retirer le marquage
          obligatoire si une quête ne doit pas casser la série.
        </p>
      </SystemPanel>
      {GROUPS.map((module) => {
        const items = questsFor(game.state, module, "daily");
        if (items.length === 0) return null;
        return (
          <SystemPanel key={module} kicker={MODULE_LABELS[module]} title={MODULE_LABELS[module]}>
            {items.map((quest) => {
              const done = quest.track === "minutes"
                ? isQuestDoneOn(game.state, quest, game.viewDate)
                : isQuestDoneOn(game.state, quest, game.viewDate);
              return (
                <div key={quest.id} className="sys-row">
                  <button type="button" className="sys-check" aria-pressed={done} onClick={() => toggle(quest)}>
                    {done ? "✓" : ""}
                    <span className="sr-only">{done ? "Annuler" : "Valider"} {quest.title}</span>
                  </button>
                  <QuestIcon quest={quest} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{quest.title}</p>
                      {quest.required ? <Badge variant="outline">Obligatoire</Badge> : null}
                    </div>
                    <p className="text-xs text-sys-dim">
                      {quest.track === "minutes" || quest.id === ID.podcast
                        ? "Ouvre Podcast pour choisir ton épisode."
                        : quest.target
                          ? `Objectif ${quest.target} ${quest.unit ?? ""} · +${quest.xp} XP`
                          : `+${quest.xp} XP`}
                    </p>
                  </div>
                  <Button variant="ghost" className="h-11" onClick={() => setEditing(quest)}>
                    Modifier
                  </Button>
                </div>
              );
            })}
          </SystemPanel>
        );
      })}
      {quests.length === 0 ? (
        <SystemPanel kicker="aucune quête" title="Le tableau est vide.">
          <EmptyLine>Ajoute une quête, ou restaure les modèles dans les réglages.</EmptyLine>
        </SystemPanel>
      ) : null}
      {creating ? (
        <QuestForm open onOpenChange={setCreating} preset={{ module: "custom", kind: "daily", required: false }} />
      ) : null}
      {editing ? <QuestForm key={editing.id} open onOpenChange={() => setEditing(null)} initial={editing} /> : null}
    </div>
  );
}
