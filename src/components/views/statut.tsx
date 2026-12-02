"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useGame } from "@/components/game-provider";
import { useGo } from "@/components/go-context";
import { Meter, SystemPanel } from "@/components/system-panel";
import { isQuestDoneOn, mainProgress, questsFor } from "@/lib/game";
import { STAT_LABELS, type StatKey } from "@/lib/types";

const STATS: StatKey[] = ["force", "endurance", "intelligence", "richesse", "discipline"];

export function StatutView() {
  const game = useGame();
  const go = useGo();
  const { derived, state, today } = game;
  const gold = derived.rank === "A" || derived.rank === "S";
  const maxStat = Math.max(30, ...STATS.map((stat) => derived.stats[stat]));
  const required = state.quests.filter(
    (quest) => !quest.deletedAt && !quest.archived && quest.kind === "daily" && quest.required && quest.createdOn <= today,
  );
  const mains = questsFor(state, "principale", "main");

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
      <SystemPanel kicker="fenêtre de statut" title={state.player.name} tone={gold ? "gold" : "default"}>
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm text-sys-dim">{derived.title}</p>
            <p className="mt-3 font-mono text-sm tracking-[0.2em] text-sys-cyan">NIVEAU {derived.level}</p>
          </div>
          <div className="text-right">
            <p className={`sys-rank text-7xl ${gold ? "text-sys-gold" : "text-white"}`}>{derived.rank}</p>
            <p className="sys-kicker mt-1">Rang</p>
          </div>
        </div>
        <div className="mt-5">
          <div className="mb-1 flex justify-between text-xs text-sys-dim">
            <span>XP {derived.into} / {derived.need}</span>
            <span>{derived.xp} au total</span>
          </div>
          <Meter value={derived.into} max={derived.need} label="Expérience" />
        </div>
        <div className="mt-5 grid gap-2">
          {STATS.map((stat) => (
            <div key={stat} className="grid grid-cols-[6.5rem_1fr_2.2rem] items-center gap-2">
              <span className="text-xs tracking-[0.14em] text-sys-dim uppercase">{STAT_LABELS[stat]}</span>
              <Meter value={derived.stats[stat]} max={maxStat} label={STAT_LABELS[stat]} />
              <span className="text-right font-mono text-sm tabular-nums">{derived.stats[stat]}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <Badge variant="outline">Série {derived.streak} j</Badge>
          <Badge variant="outline">Puissance {derived.power}</Badge>
          <Badge variant="outline">
            Quêtes {derived.requiredDone}/{derived.requiredTotal}
          </Badge>
        </div>
        <p className="mt-4 text-sm leading-6 text-sys-dim">
          Objectif du chasseur : être plus fort et plus riche d&apos;ici décembre 2027.
        </p>
      </SystemPanel>

      <div className="grid gap-4">
        {derived.penalty ? (
          <SystemPanel kicker="zone de pénalité" title="Hier n'est pas clos." tone="danger">
            <p className="text-sm leading-6 text-sys-dim">
              Les quêtes obligatoires d&apos;hier ne sont pas toutes validées. Ce n&apos;est pas une chute, c&apos;est un rappel.
            </p>
            <Button className="mt-4 h-11" onClick={() => go("/quetes")}>
              Reprendre les quêtes
            </Button>
          </SystemPanel>
        ) : null}
        <SystemPanel
          kicker="quête quotidienne"
          title="Aujourd'hui"
          action={
            <Button variant="outline" className="h-9" onClick={() => go("/quetes")}>
              Tout voir
            </Button>
          }
        >
          {required.length === 0 ? (
            <p className="text-sm text-sys-dim">Aucune quête obligatoire. Ajoutes-en une si tu veux une série.</p>
          ) : (
            <ul className="grid gap-2">
              {required.slice(0, 6).map((quest) => {
                const done = isQuestDoneOn(state, quest, today);
                return (
                  <li key={quest.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className={done ? "text-sys-dim line-through" : ""}>{quest.title}</span>
                    <span className="font-mono text-xs text-sys-cyan">{done ? "OK" : "—"}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-xs text-sys-dim">
            La discipline se forge dans la routine. La séance détaillée est dans Sport.
          </p>
        </SystemPanel>
        <SystemPanel kicker="quête principale" title="Jusqu'au 31 décembre 2027">
          <div className="grid gap-3">
            {mains.map((quest) => {
              const progress = mainProgress(state, quest, today);
              return (
                <button key={quest.id} type="button" className="text-left" onClick={() => go("/principale")}>
                  <div className="mb-1 flex justify-between gap-2 text-sm">
                    <span>{quest.title}</span>
                    <span className="font-mono text-xs text-sys-dim">
                      {Math.min(progress.current, progress.target)}/{progress.target}
                    </span>
                  </div>
                  <Meter value={progress.current} max={progress.target} label={quest.title} />
                </button>
              );
            })}
          </div>
        </SystemPanel>
      </div>
    </div>
  );
}
