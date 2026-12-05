"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DaySwitch } from "@/components/day-switch";
import { QuestForm } from "@/components/quest-form";
import { useGame } from "@/components/game-provider";
import { QuestIcon } from "@/components/section-icons";
import { useGo } from "@/components/go-context";
import { SystemPanel } from "@/components/system-panel";
import { isQuestDoneOn, questsFor } from "@/lib/game";
import { ID, type Quest } from "@/lib/types";

export function RoutineView() {
  const game = useGame();
  const go = useGo();
  const quests = questsFor(game.state, "routine", "daily");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Quest | null>(null);

  return (
    <div className="grid gap-4">
      <SystemPanel
        kicker="routine du matin"
        title="Avant le bruit du monde"
        action={<Button className="h-11" onClick={() => setCreating(true)}>Ajouter</Button>}
      >
        <DaySwitch />
        <label className="mt-4 grid max-w-xs gap-1.5">
          <span className="sys-kicker">Heure de lever</span>
          <Input type="time" value={game.state.player.wakeTime} onChange={(event) => game.setWakeTime(event.target.value)} />
        </label>
      </SystemPanel>
      <SystemPanel kicker="checklist" title="À valider">
        {quests.map((quest) => {
          const done = isQuestDoneOn(game.state, quest, game.viewDate);
          const detail = quest.id === ID.lever ? `Heure visée : ${game.state.player.wakeTime}.` : quest.description;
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
              <QuestIcon quest={quest} />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{quest.title}</p>
                <p className="text-xs text-sys-dim">{detail}</p>
              </div>
              <Button variant="ghost" className="h-11" onClick={() => setEditing(quest)}>Modifier</Button>
            </div>
          );
        })}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" className="h-11" onClick={() => go("/sport")}>Ouvrir le sport</Button>
          <Button variant="outline" className="h-11" onClick={() => go("/podcast")}>Ouvrir le podcast</Button>
        </div>
      </SystemPanel>
      {creating ? (
        <QuestForm open onOpenChange={setCreating} preset={{ module: "routine", kind: "daily", required: true, stat: "discipline", xp: 12 }} />
      ) : null}
      {editing ? <QuestForm key={editing.id} open onOpenChange={() => setEditing(null)} initial={editing} /> : null}
    </div>
  );
}
