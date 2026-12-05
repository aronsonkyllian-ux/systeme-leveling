"use client";

import { Headphones, Play, SkipForward, Undo2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DaySwitch } from "@/components/day-switch";
import { useGame } from "@/components/game-provider";
import { Meter, SystemPanel } from "@/components/system-panel";
import { formatShortDate } from "@/lib/dates";
import { mainProgress, questsFor } from "@/lib/game";
import { currentPodcast, isPodcastDoneOn, listenedCount, recentListened } from "@/lib/podcast";
import { CATEGORY_LABELS } from "@/lib/podcasts";
import { ID } from "@/lib/types";

function linkClass(primary: boolean): string {
  return `inline-flex h-12 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-all ${
    primary
      ? "bg-red-600 text-white hover:bg-red-500"
      : "border border-cyan-300/50 bg-secondary text-secondary-foreground hover:bg-accent"
  }`;
}

export function PodcastView() {
  const game = useGame();
  const current = currentPodcast(game.state);
  const done = isPodcastDoneOn(game.state, game.viewDate);
  const total = listenedCount(game.state);
  const main = questsFor(game.state, "principale", "main").find((quest) => quest.id === ID.podcastMain);
  const progress = main ? mainProgress(game.state, main, game.today) : null;
  const recent = recentListened(game.state);
  const quest = game.state.quests.find((item) => item.id === ID.podcast);

  return (
    <div className="grid gap-4">
      <SystemPanel kicker="podcast" title="Écouter pour devenir plus fort">
        <DaySwitch />
        <p className="mt-3 text-sm leading-6 text-sys-dim">
          Pas le temps de lire ? Un épisode par jour suffit à valider la quête
          {quest ? ` (+${quest.xp} XP, Intelligence +${quest.statGain})` : ""}. Dès que tu valides, le Système te
          propose le suivant. Rien ne se répète.
        </p>
        {done ? (
          <p className="mt-3 rounded-lg border border-cyan-300/50 bg-cyan-500/10 px-3 py-2 text-sm text-white">
            Quête du jour validée. Tu peux continuer avec un épisode bonus : il compte pour la quête principale.
          </p>
        ) : null}
      </SystemPanel>

      <SystemPanel
        kicker={current.kind === "latest" ? "dernier épisode" : done ? "épisode suivant" : "épisode du jour"}
        title={current.kind === "episode" ? current.episode.title : `Dernier épisode de ${current.show.name}`}
        tone={done ? "default" : "gold"}
      >
        {current.kind === "episode" ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{CATEGORY_LABELS[current.episode.category]}</Badge>
              <span className="font-mono text-xs text-sys-cyan">{current.episode.minutes} min</span>
              {current.replay ? <Badge variant="outline">Passé précédemment</Badge> : null}
            </div>
            <p className="mt-3 flex items-center gap-2 text-sm text-sys-dim">
              <Headphones className="size-4" /> {current.show.name}
            </p>
            <p className="mt-2 text-sm leading-6">{current.episode.why}</p>
          </>
        ) : (
          <p className="text-sm leading-6 text-sys-dim">
            Tu as écouté toute la sélection. Ouvre la chaîne de {current.show.name} et prends le dernier épisode
            publié.
          </p>
        )}

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <a
            className={linkClass(true)}
            href={current.kind === "episode" ? current.episode.youtube : current.show.youtube}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Play className="size-4" /> YouTube
          </a>
          {current.show.amazon ? (
            <a className={linkClass(false)} href={current.show.amazon} target="_blank" rel="noopener noreferrer">
              <Headphones className="size-4" /> Amazon Music
            </a>
          ) : null}
        </div>
        {current.show.amazon ? (
          <p className="mt-1 text-xs text-sys-dim">Amazon Music ouvre la page du podcast, l&apos;épisode se retrouve dans la liste.</p>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            className="h-12 flex-1"
            onClick={() => game.listenPodcast(current.kind === "episode" ? current.episode.id : current.id)}
          >
            J&apos;ai écouté
          </Button>
          <Button
            variant="outline"
            className="h-12"
            onClick={() => game.skipPodcast(current.kind === "episode" ? current.episode.id : current.id)}
          >
            <SkipForward className="size-4" /> Passer
          </Button>
        </div>
      </SystemPanel>

      <SystemPanel kicker="progression" title={`${total} épisode${total > 1 ? "s" : ""} écouté${total > 1 ? "s" : ""}`}>
        {main && progress ? (
          <>
            <Meter value={progress.current} max={progress.target} label={main.title} />
            <p className="mt-1 font-mono text-xs text-sys-dim">
              {main.title} · {Math.min(progress.current, progress.target)}/{progress.target}
            </p>
          </>
        ) : null}
        {recent.length > 0 ? (
          <div className="mt-3">
            {recent.map(({ entry, title, show }) => (
              <div key={entry.id} className="sys-row">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-xs text-sys-dim">
                    {show} · {formatShortDate(entry.date)}
                  </p>
                </div>
              </div>
            ))}
            <Button variant="ghost" className="mt-2 h-11" onClick={game.undoPodcast}>
              <Undo2 className="size-4" /> Annuler le dernier épisode du jour
            </Button>
          </div>
        ) : (
          <p className="mt-3 text-sm text-sys-dim">Aucun épisode validé pour l&apos;instant.</p>
        )}
      </SystemPanel>
    </div>
  );
}
