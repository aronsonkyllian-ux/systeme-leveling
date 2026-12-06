"use client";

import { useCallback, useEffect, useState } from "react";
import { BootScreen, GameProvider, useGame } from "@/components/game-provider";
import { GoProvider } from "@/components/go-context";
import { Chrome } from "@/components/chrome";
import { SystemPopups } from "@/components/popups";
import { stripBase, titleForView, viewFromPath, withBase } from "@/lib/routes";
import { ArgentView } from "@/components/views/argent";
import { PodcastView } from "@/components/views/podcast";
import { PrincipaleView } from "@/components/views/principale";
import { QuetesView } from "@/components/views/quetes";
import { RapportView } from "@/components/views/rapport";
import { ReglagesView } from "@/components/views/reglages";
import { RoutineView } from "@/components/views/routine";
import { SportView } from "@/components/views/sport";
import { CryptoView } from "@/components/views/crypto";
import { RadarView } from "@/components/views/radar";
import { VintedView } from "@/components/views/vinted";
import { SystemPanel } from "@/components/system-panel";
import { Button } from "@/components/ui/button";

export function AppShell() {
  const [path, setPath] = useState<string | null>(null);
  const go = useCallback((href: string) => {
    const target = withBase(href);
    if (window.location.pathname !== target) window.history.pushState(null, "", target);
    setPath(stripBase(target));
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const read = () => setPath(stripBase(window.location.pathname));
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  return (
    <GameProvider>
      <GoProvider value={go}>
        <Ready path={path} go={go} />
      </GoProvider>
    </GameProvider>
  );
}

function Ready({ path, go }: { path: string | null; go: (href: string) => void }) {
  const game = useGame();
  const view = viewFromPath(path ?? "/");

  useEffect(() => {
    if (!path) return;
    document.title = `${titleForView(view)} — Système`;
  }, [path, view]);

  if (!game.ready || !path) return <BootScreen />;

  return (
    <Chrome path={path}>
      <SystemPopups />
      {view === "quetes" ? <QuetesView /> : null}
      {view === "sport" ? <SportView /> : null}
      {view === "routine" ? <RoutineView /> : null}
      {view === "podcast" ? <PodcastView /> : null}
      {view === "argent" ? <ArgentView /> : null}
      {view === "rapport" ? <RapportView /> : null}
      {view === "vinted" ? <VintedView /> : null}
      {view === "crypto" ? <CryptoView /> : null}
      {view === "radar" ? <RadarView /> : null}
      {view === "principale" ? <PrincipaleView /> : null}
      {view === "reglages" ? <ReglagesView /> : null}
      {view === "inconnu" ? (
        <SystemPanel kicker="fréquence inconnue" title="Cette voie n'existe pas.">
          <p className="text-sm text-sys-dim">Le Système ne reconnaît pas cette adresse.</p>
          <Button className="mt-4 h-11" onClick={() => go("/")}>
            Retour aux quêtes
          </Button>
        </SystemPanel>
      ) : null}
    </Chrome>
  );
}
