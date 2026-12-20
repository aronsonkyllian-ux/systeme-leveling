"use client";

import { useEffect, useState, type ReactNode } from "react";
import { HandCoins, LayoutDashboard, PiggyBank, Plus, Settings, Sparkles, Target, Wallet, X } from "lucide-react";
import { cn } from "cn";
import { useFinance } from "@/components/finance-provider";
import { useGo } from "@/components/go-context";
import { QuickAdd } from "@/components/quick-add";
import { formatLongDate } from "@/lib/dates";
import { ROUTES, type ViewId } from "@/lib/routes";

const ICONS: Record<ViewId, typeof Wallet> = {
  accueil: LayoutDashboard,
  budget: Wallet,
  projets: Target,
  versements: PiggyBank,
  perso: Sparkles,
  reglages: Settings,
};

function useOffline() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return offline;
}

export function Chrome({ view, children }: { view: ViewId; children: ReactNode }) {
  const app = useFinance();
  const go = useGo();
  const isPerso = view === "perso";
  const offline = useOffline() || app.syncStatus === "offline";
  const dot = offline
    ? { color: "bg-amber-300", label: "Hors ligne" }
    : app.syncStatus === "error"
      ? { color: "bg-rose-400", label: "Synchronisation interrompue" }
      : app.syncStatus === "synced"
        ? { color: "bg-emerald-300 shadow-[0_0_10px_#6ee7b7]", label: "Synchronisé" }
        : app.syncStatus === "syncing"
          ? { color: "bg-cyan-300 animate-pulse", label: "Synchronisation…" }
          : { color: "bg-white/40", label: "Sur cet appareil" };
  const main = ROUTES.filter((route) => route.view !== "reglages");

  return (
    <div className={cn("min-h-dvh", isPerso && "theme-perso")}>
      <div className="bg-blobs" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <aside className="glass-side fixed inset-y-0 left-0 z-30 hidden w-60 flex-col px-3 py-5 md:flex">
        <div className="flex items-center gap-2 px-2">
          <span className="brand-mark">
            {isPerso ? <Sparkles className="size-4" /> : <HandCoins className="size-4" />}
          </span>
          <p className="text-lg font-semibold">{isPerso ? "Perso" : "Mes Finances"}</p>
        </div>
        <nav className="mt-6 grid gap-1">
          {ROUTES.map((route) => {
            const Icon = ICONS[route.view];
            return (
              <button key={route.href} type="button" className="side-btn" aria-current={view === route.view ? "page" : undefined} onClick={() => go(route.href)}>
                <Icon className="size-4.5" />
                {route.label}
              </button>
            );
          })}
        </nav>
        {!isPerso ? (
          <button type="button" className="add-btn mt-6" onClick={() => app.setQuickAdd(true)}>
            <Plus className="size-4" /> Ajouter une dépense
          </button>
        ) : null}
      </aside>

      <div className="md:pl-60">
        <header className="glass-header sticky top-0 z-20 flex items-center justify-between gap-3 px-4 py-3 backdrop-blur-md md:px-8">
          <div className="flex min-w-0 items-center gap-2 md:hidden">
            <span className="brand-mark">
              {isPerso ? <Sparkles className="size-4" /> : <HandCoins className="size-4" />}
            </span>
            <p className="truncate font-semibold">{isPerso ? "Perso" : "Mes Finances"}</p>
          </div>
          <p className="hidden text-sm text-white/60 md:block">{formatLongDate(app.today)}</p>
          <div className="flex items-center gap-2">
            <span className={`size-2.5 rounded-full ${dot.color}`} title={dot.label} aria-label={dot.label} role="img" />
            <button type="button" className="icon-btn md:hidden" aria-label="Réglages" onClick={() => go("/reglages")}>
              <Settings />
            </button>
          </div>
        </header>
        {offline ? (
          <p className="mx-4 mt-2 rounded-xl bg-amber-300/10 px-3 py-2 text-sm text-amber-100 md:mx-8">
            Hors ligne : tes saisies restent sur cet appareil et partiront au retour du réseau.
          </p>
        ) : null}
        <main className="fade-in mx-auto grid w-full max-w-5xl gap-4 px-4 pt-3 pb-32 md:px-8 md:pt-6 md:pb-16" key={view}>
          {children}
        </main>
      </div>

      {!isPerso ? (
        <button type="button" className="fab md:hidden" aria-label="Ajouter une dépense" onClick={() => app.setQuickAdd(true)}>
          <Plus className="size-7" />
        </button>
      ) : null}

      <nav className="tabbar fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 md:hidden">
        {main.map((route) => {
          const Icon = ICONS[route.view];
          return (
            <button key={route.href} type="button" className="tab" aria-current={view === route.view ? "page" : undefined} onClick={() => go(route.href)}>
              <span className="tab-pill">
                <Icon className="size-5" />
              </span>
              {route.label}
            </button>
          );
        })}
      </nav>

      <QuickAdd />

      <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] grid justify-items-center gap-2 px-4" aria-live="polite">
        {app.toasts.map((toast) => (
          <div key={toast.id} className="toast pointer-events-auto">
            <div className="min-w-0">
              <p className="text-sm font-medium">{toast.title}</p>
              {toast.detail ? <p className="text-xs text-white/65">{toast.detail}</p> : null}
            </div>
            <button type="button" className="text-white/60" aria-label="Fermer" onClick={() => app.dismissToast(toast.id)}>
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
