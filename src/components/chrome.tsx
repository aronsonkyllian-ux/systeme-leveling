"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  BookOpen,
  Dumbbell,
  LineChart,
  Menu,
  ScrollText,
  Settings,
  Shield,
  Store,
  SunMedium,
  Target,
  Wallet,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useGame } from "@/components/game-provider";
import { useGo } from "@/components/go-context";
import { formatLongDate } from "@/lib/dates";
import { ROUTES } from "@/lib/routes";

function useBrowserOffline() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(typeof navigator !== "undefined" && !navigator.onLine);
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

const ICONS = {
  "/": Shield,
  "/quetes": ScrollText,
  "/principale": Target,
  "/sport": Dumbbell,
  "/routine": SunMedium,
  "/lecture": BookOpen,
  "/argent": Wallet,
  "/rapport": LineChart,
  "/vinted": Store,
  "/reglages": Settings,
} as const;

function cleanPath(path: string): string {
  return path.split("?")[0].replace(/\/$/, "") || "/";
}

export function Chrome({ path, children }: { path: string; children: ReactNode }) {
  const game = useGame();
  const go = useGo();
  const offline = useBrowserOffline();
  const [menu, setMenu] = useState(false);
  const current = cleanPath(path);
  const browserOffline = game.syncStatus === "offline" || offline;
  const groups = [...new Set(ROUTES.map((route) => route.group))];

  function navigate(href: string) {
    setMenu(false);
    go(href);
  }

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-cyan-200/30 bg-[#06101ccc] px-3 py-5 backdrop-blur md:flex">
        <p className="sys-kicker px-2">Fenêtre de statut</p>
        <p className="mt-2 px-2 text-lg font-semibold">{game.state.player.name}</p>
        <p className="px-2 text-sm text-sys-dim">
          Rang {game.derived.rank} · Niv. {game.derived.level}
        </p>
        <nav className="mt-6 grid gap-4 overflow-auto">
          {groups.map((group) => (
            <div key={group}>
              <p className="sys-kicker px-2 opacity-70">{group}</p>
              <div className="mt-1">
                {ROUTES.filter((route) => route.group === group).map((route) => {
                  const Icon = ICONS[route.href];
                  return (
                    <button
                      key={route.href}
                      type="button"
                      className="nav-btn"
                      aria-current={current === route.href ? "page" : undefined}
                      onClick={() => navigate(route.href)}
                    >
                      <Icon />
                      {route.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      <div className="md:pl-60">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-cyan-200/25 bg-[#04070fe6] px-4 py-3 backdrop-blur">
          <div className="min-w-0">
            <p className="sys-kicker">Système</p>
            <p className="truncate text-sm text-sys-dim">{formatLongDate(game.viewDate)}</p>
          </div>
          <div className="flex items-center gap-3 text-right">
            <div>
              <p className="font-mono text-sm">
                {game.derived.rank}-{game.derived.level}
              </p>
              <p className="text-xs text-sys-dim">Série {game.derived.streak}</p>
            </div>
            <span
              className={`size-2.5 rounded-full ${
                browserOffline
                  ? "bg-amber-300"
                  : game.syncStatus === "error"
                    ? "bg-sys-danger"
                    : game.syncStatus === "synced"
                      ? "bg-cyan-300 shadow-[0_0_10px_#8ae8ff]"
                      : "bg-cyan-100/40"
              }`}
              title={browserOffline ? "Hors ligne" : game.syncStatus === "synced" ? "Synchronisé" : "Sur cet appareil"}
            />
          </div>
        </header>
        {browserOffline ? (
          <p className="border-b border-amber-200/30 bg-amber-300/10 px-4 py-2 text-sm text-amber-100">
            Hors ligne. Tes saisies restent sur cet appareil et partiront dès que la liaison revient.
          </p>
        ) : null}
        <main className="mx-auto grid w-full max-w-5xl gap-4 px-4 py-4 pb-28 md:px-8 md:py-8 md:pb-16">
          {children}
        </main>
      </div>

      <nav className="dock fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-cyan-200/30 bg-[#06101cf2] backdrop-blur md:hidden">
        {[
          ["/", "Statut", Shield],
          ["/quetes", "Quêtes", ScrollText],
          ["/sport", "Sport", Dumbbell],
          ["/argent", "Argent", Wallet],
        ].map(([href, label, Icon]) => {
          const Cmp = Icon as typeof Shield;
          const active = current === href;
          return (
            <button
              key={String(href)}
              type="button"
              className={`grid min-h-14 place-items-center gap-0.5 text-[11px] ${active ? "text-cyan-100" : "text-sys-dim"}`}
              aria-current={active ? "page" : undefined}
              onClick={() => navigate(String(href))}
            >
              <Cmp className="size-5" />
              {String(label)}
            </button>
          );
        })}
        <button type="button" className="grid min-h-14 place-items-center gap-0.5 text-[11px] text-sys-dim" onClick={() => setMenu(true)}>
          <Menu className="size-5" />
          Menu
        </button>
      </nav>

      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="bottom" className="pb-8">
          <SheetHeader>
            <SheetTitle>Menu du Système</SheetTitle>
          </SheetHeader>
          <div className="grid gap-1 px-4">
            {ROUTES.map((route) => {
              const Icon = ICONS[route.href];
              return (
                <button key={route.href} type="button" className="nav-btn" onClick={() => navigate(route.href)}>
                  <Icon />
                  {route.label}
                </button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
