"use client";

import { useCallback, useEffect, useState } from "react";
import { FinanceProvider } from "@/components/finance-provider";
import { GoProvider } from "@/components/go-context";
import { Chrome } from "@/components/chrome";
import { stripBase, titleForView, viewFromPath, withBase } from "@/lib/routes";
import { AccueilView } from "@/components/views/accueil";
import { BudgetView } from "@/components/views/budget";
import { ProjetsView } from "@/components/views/projets";
import { PortefeuilleView } from "@/components/views/portefeuille";
import { PersoView } from "@/components/views/perso";
import { ReglagesView } from "@/components/views/reglages";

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

  const view = viewFromPath(path ?? "/");

  useEffect(() => {
    if (path) document.title = `${titleForView(view)} — Mes Finances`;
  }, [path, view]);

  return (
    <FinanceProvider>
      <GoProvider value={go}>
        {path ? (
          <Chrome view={view}>
            {view === "accueil" ? <AccueilView /> : null}
            {view === "budget" ? <BudgetView /> : null}
            {view === "projets" ? <ProjetsView /> : null}
            {view === "portefeuille" ? <PortefeuilleView /> : null}
            {view === "perso" ? <PersoView /> : null}
            {view === "reglages" ? <ReglagesView /> : null}
          </Chrome>
        ) : null}
      </GoProvider>
    </FinanceProvider>
  );
}
