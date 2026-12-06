"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  Headphones,
  Coins,
  Dumbbell,
  LineChart,
  Menu,
  Radar,
  ScrollText,
  Settings,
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
  "/": ScrollText,
  "/principale": Target,
  "/sport": Dumbbell,
  "/routine": SunMedium,
  "/podcast": Headphones,
  "/argent": Wallet,
  "/rapport": LineChart,
  "/vinted": Store,
  "/crypto": Coins,
  "/radar": Radar,
  "/reglages": Settings,
} as const;

const DOCK_HREFS = ["/", "/sport", "/argent", "/vinted", "/crypto"];
const PLUS_FEATURED = ["/radar", "/podcast"];
const PLUS_HREFS = ["/radar", "/podcast", "/routine", "/rapport", "/principale", "/reglages"];

function cleanPath(path: string): string {
  return path.split("?")[0].replace(/\/$/, "") || "/";
}

export function Chrome({ path, children }: { path: string; children: ReactNode }) {
  const game = useGame();
  const go = useGo();
  const offline = useBrowserOffline();
  const [menu, setMenu] = useState(false);
  const cleaned = cleanPath(path);
  const current = cleaned === "/quetes" ? "/" : cleaned;
  const browserOffline = game.syncStatus === "offline" || offline;
  const groups = [...new Set(ROUTES.map((route) => route.group))];

  function navigate(href: string) {
    setMenu(false);
    go(href);
  }

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-cyan-200/20 bg-[#0b0816e6] px-3 py-5 backdrop-blur md:flex">
        <p className="sys-kicker px-2">Chasseur</p>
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
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-cyan-200/20 bg-[#07060de6] px-4 py-3 backdrop-blur">
          <div className="min-w-0">
            <p className="sys-kicker">Système</p>
            <p className="truncate text-sm text-sys-dim">{formatLongDate(game.viewDate)}</p>
          </div>
          <div className="flex items-center gap-3 text-right">
            <div className="w-28 sm:w-40" title={`${game.derived.xp} XP au total`}>
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-mono text-sm">
                  {game.derived.rank} · Niv. {game.derived.level}
                </p>
                <p className="text-[11px] text-sys-dim">Série {game.derived.streak}</p>
              </div>
              <div
                className="sys-bar mt-1.5 !h-2"
                role="progressbar"
                aria-label="Expérience"
                aria-valuemin={0}
                aria-valuemax={game.derived.need}
                aria-valuenow={game.derived.into}
              >
                <div
                  className="sys-bar-fill h-full"
                  style={{ width: `${Math.min(100, (game.derived.into / Math.max(1, game.derived.need)) * 100)}%` }}
                />
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-sys-dim">
                {game.derived.into}/{game.derived.need} XP
              </p>
            </div>
            <span
              className={`size-2.5 rounded-full ${
                browserOffline
                  ? "bg-amber-300"
                  : game.syncStatus === "error"
                    ? "bg-sys-danger"
                    : game.syncStatus === "synced"
                      ? "bg-cyan-300 shadow-[0_0_10px_#a78bfa]"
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

      <nav className="dock fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 backdrop-blur md:hidden">
        {[
          ["/", "Quêtes", ScrollText],
          ["/sport", "Sport", Dumbbell],
          ["/argent", "Argent", Wallet],
          ["/vinted", "Vinted", Store],
          ["/crypto", "Crypto", Coins],
        ].map(([href, label, Icon]) => {
          const Cmp = Icon as typeof ScrollText;
          const active = current === href;
          return (
            <button
              key={String(href)}
              type="button"
              className="dock-item"
              aria-current={active ? "page" : undefined}
              onClick={() => navigate(String(href))}
            >
              <span className="dock-pill">
                <Cmp className="size-5" />
              </span>
              {String(label)}
            </button>
          );
        })}
        <button
          type="button"
          className="dock-item"
          aria-current={PLUS_HREFS.includes(current) ? "page" : undefined}
          onClick={() => setMenu(true)}
        >
          <span className="dock-pill">
            <Menu className="size-5" />
          </span>
          Plus
        </button>
      </nav>

      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="bottom" className="pb-8">
          <SheetHeader>
            <SheetTitle>Plus</SheetTitle>
          </SheetHeader>
          <div className="grid gap-3 px-4">
            <div>
              <p className="sys-kicker px-2">À suivre</p>
              <div className="mt-1 grid gap-1">
                {ROUTES.filter((route) => PLUS_FEATURED.includes(route.href)).map((route) => {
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
            <div>
              <p className="sys-kicker px-2">Autres</p>
              <div className="mt-1 grid gap-1">
                {ROUTES.filter((route) => !DOCK_HREFS.includes(route.href) && !PLUS_FEATURED.includes(route.href)).map((route) => {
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
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
