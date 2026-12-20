"use client";

import { useEffect, useState, type ReactNode } from "react";
import { HandCoins, LayoutDashboard, Plus, Settings, Sparkles, Target, TrendingUp, Wallet, X } from "lucide-react";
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
  portefeuille: TrendingUp,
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

  useEffect(() => {
    document.documentElement.classList.toggle("theme-perso", isPerso);
    document.body.classList.toggle("theme-perso", isPerso);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isPerso ? "#090705" : "#06070b");
    return () => {
      document.documentElement.classList.remove("theme-perso");
      document.body.classList.remove("theme-perso");
    };
  }, [isPerso]);

  const dot = offline
    ? { color: "bg-amber-300", label: "Hors ligne" }
    : app.syncStatus === "error"
      ? { color: "bg-rose-400", label: "Synchronisation interrompue" }
      : app.syncStatus === "synced"
        ? { color: "bg-emerald-300 shadow-[0_0_8px_#6ee7b7]", label: "Synchronisé" }
        : app.syncStatus === "syncing"
          ? { color: "bg-cyan-300 animate-pulse", label: "Synchronisation…" }
          : { color: "bg-white/30", label: "Sur cet appareil" };
  const main = ROUTES.filter((route) => route.view !== "reglages");

  return (
    <div className={cn("min-h-dvh", isPerso && "theme-perso")}>
      <div className="bg-blobs" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <aside className="glass-side fixed inset-y-0 left-0 z-30 hidden w-60 flex-col px-3 py-5 md:flex">
        <div className="flex items-center gap-2.5 px-2">
          <span className="brand-mark">
            {isPerso ? <Sparkles className="size-4" /> : <HandCoins className="size-4" />}
          </span>
          <p className="text-base font-semibold tracking-tight">{isPerso ? "Perso" : "Mes Finances"}</p>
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
        <header className="glass-header sticky top-0 z-20 flex items-center justify-between gap-3 px-5 py-3 md:px-8">
          <div className="flex min-w-0 items-center gap-2.5 md:hidden">
            <span className="brand-mark">
              {isPerso ? <Sparkles className="size-3.5" /> : <HandCoins className="size-3.5" />}
            </span>
            <p className="truncate text-[15px] font-semibold tracking-tight">{isPerso ? "Perso" : "Mes Finances"}</p>
          </div>
          <p className="hidden text-sm text-[#8b95a7] md:block">{formatLongDate(app.today)}</p>
          <div className="flex items-center gap-2">
            <span className={`size-2 rounded-full ${dot.color}`} title={dot.label} aria-label={dot.label} role="img" />
            {!isPerso ? (
              <button
                type="button"
                className="inline-grid size-8 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-emerald-400 text-[#04131c] shadow-[0_0_14px_rgba(34,211,238,0.35)] transition active:scale-95 md:hidden"
                aria-label="Ajouter une dépense"
                onClick={() => app.setQuickAdd(true)}
              >
                <Plus className="size-4.5 stroke-[2.6]" />
              </button>
            ) : null}
            <button type="button" className="icon-btn md:hidden" aria-label="Réglages" onClick={() => go("/reglages")}>
              <Settings />
            </button>
          </div>
        </header>
        {offline ? (
          <p className="mx-5 mt-2 rounded-2xl bg-amber-300/10 px-3.5 py-2 text-xs text-amber-100 md:mx-8">
            Hors ligne : tes saisies restent sur cet appareil.
          </p>
        ) : null}
        <main className="fade-in mx-auto grid w-full max-w-4xl gap-7 px-5 pt-2 pb-36 md:px-8 md:pt-6 md:pb-16" key={view}>
          {children}
        </main>
      </div>

      <nav className="tabbar grid grid-cols-5 md:hidden" aria-label="Navigation principale">
        {main.map((route) => {
          const Icon = ICONS[route.view];
          return (
            <button key={route.href} type="button" className="tab" aria-current={view === route.view ? "page" : undefined} onClick={() => go(route.href)}>
              <span className="tab-pill">
                <Icon className="size-[18px]" />
              </span>
              <span>{route.label}</span>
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
              {toast.detail ? <p className="text-xs text-white/60">{toast.detail}</p> : null}
            </div>
            <button type="button" className="text-white/55" aria-label="Fermer" onClick={() => app.dismissToast(toast.id)}>
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
