"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { QuestForm } from "@/components/quest-form";
import { useGame } from "@/components/game-provider";
import { Meter, SystemPanel } from "@/components/system-panel";
import { formatEUR } from "@/lib/format";
import { formatLongDate } from "@/lib/dates";
import { mainProgress, questsFor } from "@/lib/game";
import type { Quest } from "@/lib/types";

export function PrincipaleView() {
  const game = useGame();
  const quests = questsFor(game.state, "principale", "main");
  const [editing, setEditing] = useState<Quest | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <div className="grid gap-4">
      <SystemPanel
        kicker="quête principale"
        title="Décembre 2027"
        action={<Button className="h-11" onClick={() => setCreating(true)}>Ajouter</Button>}
      >
        <p className="text-sm leading-6 text-sys-dim">
          Un an pour devenir plus fort et plus riche. Ces quêtes se remplissent toutes seules à partir des quêtes
          quotidiennes, de l&apos;épargne et des podcasts écoutés. Tu peux changer l&apos;objectif.
        </p>
      </SystemPanel>
      {quests.map((quest) => {
        const progress = mainProgress(game.state, quest, game.today);
        const ratio = progress.target <= 0 ? 0 : progress.current / progress.target;
        const valueLabel =
          quest.metric === "savings-eur"
            ? `${formatEUR(progress.current)} / ${formatEUR(progress.target)}`
            : `${progress.current} / ${progress.target}`;
        const unlocked = game.state.achievements.some((item) => item.id === quest.id && !item.deletedAt);
        return (
          <SystemPanel key={quest.id} kicker={unlocked ? "terminée" : "en cours"} title={quest.title} tone={unlocked ? "gold" : "default"}>
            <p className="text-sm leading-6 text-sys-dim">{quest.description}</p>
            <div className="mt-3 flex items-end justify-between gap-3">
              <p className="font-mono text-lg">{valueLabel}</p>
              <p className="text-xs text-sys-dim">{Math.min(100, Math.round(ratio * 100))} %</p>
            </div>
            <div className="mt-2">
              <Meter value={progress.current} max={progress.target || 1} label={quest.title} />
            </div>
            <p className="mt-2 text-xs text-sys-dim">
              Échéance {quest.deadline ? formatLongDate(quest.deadline) : "non fixée"}
              {quest.deadline && quest.deadline < game.today ? " · dépassée" : ""}
            </p>
            <Button variant="outline" className="mt-3 h-11" onClick={() => setEditing(quest)}>
              Modifier l&apos;objectif
            </Button>
          </SystemPanel>
        );
      })}
      {creating ? (
        <QuestForm
          open
          onOpenChange={setCreating}
          preset={{ kind: "main", module: "principale", metric: "sport-days", goalTarget: 100, deadline: "2027-12-31", xp: 220, stat: "force", statGain: 4 }}
        />
      ) : null}
      {editing ? <QuestForm key={editing.id} open onOpenChange={() => setEditing(null)} initial={editing} /> : null}
    </div>
  );
}
