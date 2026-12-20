"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { nowStamp, todayISO } from "@/lib/dates";
import { mergeStates, sameState } from "@/lib/merge";
import { createInitialState, normalizeState } from "@/lib/migrate";
import { BASE_PATH } from "@/lib/routes";
import { loadState, saveState } from "@/lib/storage";
import { frenchAuthError, getSupabase, supabaseConfigured } from "@/lib/supabase";
import { applyFixedSeed } from "@/lib/seed-fixed";
import { applyIncomeBalanceSeed } from "@/lib/seed-income-balance";
import { applyWifeJanuaryFix } from "@/lib/seed-wife-january";
import { applySalaryPapaSeed } from "@/lib/seed-salary-papa";
import { applyBalanceMovesFix } from "@/lib/seed-balance-fix";
import { applyWifeIntoFixedSeed } from "@/lib/seed-wife-into-fixed";
import { applyPortfolioSeed } from "@/lib/seed-portfolio";
import { pullOverwrite, pushOverwrite, syncState } from "@/lib/sync";
import type { AppState } from "@/lib/types";

export type SyncStatus = "local" | "syncing" | "synced" | "offline" | "error";

export type Toast = { id: string; title: string; detail?: string };

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface FinanceApi {
  state: AppState;
  today: string;
  update: (recipe: (current: AppState) => AppState, toast?: string, detail?: string) => void;
  toasts: Toast[];
  dismissToast: (id: string) => void;
  quickAdd: boolean;
  setQuickAdd: (open: boolean) => void;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSync: string | null;
  email: string | null;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<string>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  overwriteRemote: () => Promise<void>;
  overwriteLocal: () => Promise<void>;
  exportJson: () => void;
  importJson: (file: File) => Promise<string>;
  canInstall: boolean;
  promptInstall: () => Promise<void>;
  standalone: boolean;
}

const FinanceContext = createContext<FinanceApi | null>(null);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [today, setToday] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [quickAdd, setQuickAdd] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(false);
  const stateRef = useRef<AppState | null>(null);
  const syncing = useRef(false);
  const queuedSync = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const pushToast = useCallback((title: string, detail?: string) => {
    const id = crypto.randomUUID();
    setToasts((current) => [...current, { id, title, detail }].slice(-2));
    window.setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 3200);
  }, []);

  const update = useCallback(
    (recipe: (current: AppState) => AppState, toast?: string, detail?: string) => {
      const previous = stateRef.current;
      if (!previous) return;
      const next = recipe(previous);
      stateRef.current = next;
      setState(next);
      if (toast) pushToast(toast, detail);
    },
    [pushToast],
  );

  const runSyncRef = useRef<(snapshot?: AppState) => Promise<void>>(async () => {});

  useEffect(() => {
    runSyncRef.current = async (snapshot?: AppState) => {
      const current = snapshot ?? stateRef.current;
      if (!current || !getSupabase()) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setSyncStatus("offline");
        return;
      }
      if (syncing.current) {
        queuedSync.current = true;
        return;
      }
      syncing.current = true;
      setSyncStatus("syncing");
      try {
        const result = await syncState(current);
        if (!result.ok) {
          setSyncStatus(navigator.onLine ? "error" : "offline");
          setSyncError(frenchAuthError(result.message));
          return;
        }
        setSyncError(null);
        setSyncStatus(result.mode === "synced" ? "synced" : "local");
        if (result.mode === "synced") {
          setLastSync(new Date().toISOString());
          setState((prev) => {
            const base = stateRef.current ?? prev;
            if (!base) return result.state;
            const combined = mergeStates(base, result.state);
            if (prev && sameState(combined, prev)) return prev;
            stateRef.current = combined;
            return combined;
          });
        }
      } catch (error) {
        setSyncStatus("error");
        setSyncError(frenchAuthError(error instanceof Error ? error.message : "sync"));
      } finally {
        syncing.current = false;
        if (queuedSync.current) {
          queuedSync.current = false;
          const latest = stateRef.current;
          if (latest) void runSyncRef.current(latest);
        }
      }
    };
  });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const day = todayISO();
      const stored = await loadState().catch(() => null);
      if (cancelled) return;
      const normalized = stored ? normalizeState(stored, day) : createInitialState(day, nowStamp());
      const stamp = nowStamp();
      const loaded = applyPortfolioSeed(
        applyWifeIntoFixedSeed(
          applyBalanceMovesFix(
            applySalaryPapaSeed(
              applyWifeJanuaryFix(
                applyIncomeBalanceSeed(applyFixedSeed(normalized, day, stamp), stamp),
                stamp,
              ),
              stamp,
            ),
            stamp,
          ),
          stamp,
        ),
        stamp,
      );
      stateRef.current = loaded;
      setState(loaded);
      setToday(day);
      await saveState(loaded).catch(() => undefined);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    void saveState(state).catch(() => undefined);
    const handle = window.setTimeout(() => void runSyncRef.current(state), 900);
    return () => window.clearTimeout(handle);
  }, [state]);

  useEffect(() => {
    const timer = window.setInterval(() => setToday(todayISO()), 30000);
    const onFocus = () => {
      setToday(todayISO());
      void runSyncRef.current();
    };
    const onOnline = () => void runSyncRef.current();
    const onOffline = () => setSyncStatus("offline");
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setEmail(session?.user.email ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` }).catch(() => undefined);
    }
    const onInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onInstall);
    const media = window.matchMedia("(display-mode: standalone)");
    const syncStandalone = () => setStandalone(media.matches || window.navigator.standalone === true);
    syncStandalone();
    media.addEventListener("change", syncStandalone);
    return () => {
      window.removeEventListener("beforeinstallprompt", onInstall);
      media.removeEventListener("change", syncStandalone);
    };
  }, []);

  if (!state || !today) return <BootScreen />;

  const api: FinanceApi = {
    state,
    today,
    update,
    toasts,
    dismissToast: (id) => setToasts((list) => list.filter((item) => item.id !== id)),
    quickAdd,
    setQuickAdd,
    syncStatus,
    syncError,
    lastSync,
    email,
    configured: supabaseConfigured(),
    signIn: async (mail, password) => {
      const supabase = getSupabase();
      if (!supabase) throw new Error("Supabase n'est pas configuré.");
      const { error } = await supabase.auth.signInWithPassword({ email: mail.trim(), password });
      if (error) throw new Error(frenchAuthError(error.message));
      setEmail(mail.trim());
      await runSyncRef.current(stateRef.current ?? undefined);
    },
    signUp: async (mail, password) => {
      const supabase = getSupabase();
      if (!supabase) throw new Error("Supabase n'est pas configuré.");
      const address = mail.trim();
      const { data, error } = await supabase.auth.signUp({
        email: address,
        password,
        options: { emailRedirectTo: `${window.location.origin}${BASE_PATH}/` },
      });
      if (error) throw new Error(frenchAuthError(error.message));
      if (!data.session) {
        return "Un email de confirmation vient d'être envoyé. Clique le lien, puis reviens te connecter avec le même email et le même mot de passe.";
      }
      setEmail(address);
      await runSyncRef.current(stateRef.current ?? undefined);
      return "Compte créé. Connecte-toi avec le même email sur l'autre appareil.";
    },
    signOut: async () => {
      const supabase = getSupabase();
      if (!supabase) return;
      await supabase.auth.signOut();
      setEmail(null);
      setSyncStatus("local");
    },
    syncNow: async () => runSyncRef.current(stateRef.current ?? undefined),
    overwriteRemote: async () => {
      const current = stateRef.current;
      if (!current) return;
      const result = await pushOverwrite(current);
      if (!result.ok) throw new Error(frenchAuthError(result.message));
      setSyncStatus("synced");
      setLastSync(new Date().toISOString());
      pushToast("Données envoyées", "La sauvegarde en ligne a été remplacée.");
    },
    overwriteLocal: async () => {
      const current = stateRef.current;
      if (!current) return;
      const result = await pullOverwrite(current);
      if (!result.ok) throw new Error(frenchAuthError(result.message));
      stateRef.current = result.state;
      setState(result.state);
      setSyncStatus("synced");
      setLastSync(new Date().toISOString());
      pushToast("Données récupérées", "Cet appareil affiche la sauvegarde en ligne.");
    },
    exportJson: () => {
      const current = stateRef.current;
      if (!current) return;
      const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `mes-finances-${today}.json`;
      link.click();
      URL.revokeObjectURL(url);
    },
    importJson: async (file) => {
      const parsed = JSON.parse(await file.text()) as unknown;
      update((current) => mergeStates(current, normalizeState(parsed, today)), "Sauvegarde importée", "Fusionnée avec tes données.");
      return "Sauvegarde importée et fusionnée.";
    },
    canInstall: Boolean(installEvent),
    promptInstall: async () => {
      if (!installEvent) return;
      await installEvent.prompt();
      setInstallEvent(null);
    },
    standalone,
  };

  return <FinanceContext.Provider value={api}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceApi {
  const value = useContext(FinanceContext);
  if (!value) throw new Error("Les données ne sont pas prêtes.");
  return value;
}

export function BootScreen() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="glass w-full max-w-sm p-8 text-center">
        <p className="kicker">Mes Finances</p>
        <p className="mt-3 text-sm text-white/70">Chargement…</p>
      </div>
    </div>
  );
}

declare global {
  interface Navigator {
    standalone?: boolean;
  }
}
