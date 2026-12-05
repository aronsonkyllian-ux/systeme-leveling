"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { addDays, monthOf, nowStamp, previousMonth, todayISO } from "@/lib/dates";
import { createInitialState } from "@/lib/defaults";
import {
  bumpTarget,
  clearQuestDone,
  clearSession,
  deleteQuest,
  derive,
  normalizeState,
  patchPlayer,
  patchSettings,
  raiseSessionTargets,
  restoreDefaults,
  saveQuestRecord,
  setQuestDone,
  validateSession,
  withAchievements,
  type Derived,
} from "@/lib/game";
import { listenPodcast, skipPodcast, undoPodcast } from "@/lib/podcast";
import { mergeStates, sameState } from "@/lib/merge";
import {
  hasMoneyData,
  addCryptoBuy,
  addEarning,
  addExpense,
  addSaving,
  addSavingsGoal,
  softDeleteById,
  upsertById,
} from "@/lib/money";
import { playChime, playLevel } from "@/lib/sound";
import { BASE_PATH } from "@/lib/routes";
import { loadState, saveState } from "@/lib/storage";
import { frenchAuthError, getSupabase, supabaseConfigured } from "@/lib/supabase";
import { pullOverwrite, pushOverwrite, syncState } from "@/lib/sync";
import type {
  AppState,
  Book,
  CategoryBudget,
  CryptoBuy,
  Earning,
  Expense,
  FixedExpense,
  Quest,
  Rank,
  Saving,
  SavingsGoal,
} from "@/lib/types";

export type SyncStatus = "local" | "syncing" | "synced" | "offline" | "error";

export type SystemModal =
  | { id: string; type: "daily" }
  | { id: string; type: "report"; month: string }
  | { id: string; type: "main"; title: string; xp: number };

export type SystemToast = { id: string; kicker: string; title: string; detail: string };

export type LevelEvent = { from: number; to: number; fromRank: Rank; toRank: Rank };

type Announce = { kicker: string; title: string; detail?: string };

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface GameApi {
  ready: boolean;
  state: AppState;
  derived: Derived;
  today: string;
  viewDate: string;
  setViewDate: (date: string) => void;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSync: string | null;
  email: string | null;
  configured: boolean;
  modals: SystemModal[];
  dismissModal: (id: string, action?: "report") => void;
  toasts: SystemToast[];
  dismissToast: (id: string) => void;
  levelUp: LevelEvent | null;
  dismissLevelUp: () => void;
  reportMonth: string | null;
  setReportMonth: (month: string | null) => void;
  complete: (questId: string, value?: number | null) => void;
  uncomplete: (questId: string) => void;
  listenPodcast: (id: string) => void;
  skipPodcast: (id: string) => void;
  undoPodcast: () => void;
  raiseTarget: (questId: string) => void;
  validateSession: (values: Record<string, number>) => void;
  cancelSession: () => void;
  raiseSessionTargets: () => void;
  saveQuest: (quest: Quest) => void;
  removeQuest: (id: string) => void;
  restoreQuests: () => void;
  setWakeTime: (value: string) => void;
  setName: (value: string) => void;
  setCustomTitle: (value: string | null) => void;
  setSound: (value: boolean) => void;
  setYearlyBookGoal: (value: number) => void;
  saveExpense: (expense: Expense) => void;
  deleteExpense: (id: string) => void;
  saveFixed: (expense: FixedExpense) => void;
  stopFixed: (id: string) => void;
  reviveFixed: (id: string) => void;
  deleteFixed: (id: string) => void;
  setSalary: (month: string, amount: number | null) => void;
  saveSaving: (saving: Saving) => void;
  deleteSaving: (id: string) => void;
  saveGoal: (goal: SavingsGoal) => void;
  deleteGoal: (id: string) => void;
  saveCrypto: (buy: CryptoBuy) => void;
  deleteCrypto: (id: string) => void;
  saveEarning: (earning: Earning) => void;
  deleteEarning: (id: string) => void;
  saveBook: (book: Book) => void;
  deleteBook: (id: string) => void;
  saveBudget: (budget: CategoryBudget) => void;
  deleteBudget: (id: string) => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<string>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  overwriteRemote: () => Promise<void>;
  overwriteLocal: () => Promise<void>;
  exportJson: () => void;
  importJson: (file: File) => Promise<void>;
  canInstall: boolean;
  promptInstall: () => Promise<void>;
  standalone: boolean;
}

const GameContext = createContext<GameApi | null>(null);

function bootModals(state: AppState, today: string): SystemModal[] {
  const list: SystemModal[] = [];
  const prev = previousMonth(today);
  if (
    monthOf(today) !== prev &&
    state.settings.monthReportSeenFor !== prev &&
    hasMoneyData(state, prev, today)
  ) {
    list.push({ id: `report-${prev}`, type: "report", month: prev });
  }
  if (state.settings.dailyPopupSeenOn !== today) {
    list.push({ id: "daily", type: "daily" });
  }
  return list;
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState("");
  const [viewDate, setViewDateState] = useState("");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [modals, setModals] = useState<SystemModal[]>([]);
  const [toasts, setToasts] = useState<SystemToast[]>([]);
  const [levelUp, setLevelUp] = useState<LevelEvent | null>(null);
  const [reportMonth, setReportMonth] = useState<string | null>(null);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(false);
  const stateRef = useRef<AppState | null>(null);
  const todayRef = useRef(today);
  const viewDateRef = useRef(viewDate);
  const syncing = useRef(false);
  const queuedSync = useRef(false);

  useEffect(() => {
    todayRef.current = today;
    viewDateRef.current = viewDate;
    stateRef.current = state;
  }, [today, viewDate, state]);

  const pushToast = useCallback((toast: Omit<SystemToast, "id">) => {
    const id = crypto.randomUUID();
    setToasts((current) => [...current, { ...toast, id }].slice(-2));
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const commit = useCallback(
    (recipe: (current: AppState) => AppState, announce?: Announce) => {
      const prev = stateRef.current;
      if (!prev) return;
      const before = derive(prev, todayRef.current);
      const wrapped = withAchievements(recipe(prev), todayRef.current, nowStamp());
      const after = derive(wrapped.state, todayRef.current);
      stateRef.current = wrapped.state;
      setState(wrapped.state);
      if (after.level > before.level) {
        setLevelUp({ from: before.level, to: after.level, fromRank: before.rank, toRank: after.rank });
        if (wrapped.state.settings.sound) playLevel();
      } else if ((announce || wrapped.unlocked.length > 0) && wrapped.state.settings.sound) {
        playChime();
      }
      if (announce) {
        const gained = after.xp - before.xp;
        pushToast({
          kicker: announce.kicker,
          title: announce.title,
          detail: announce.detail ?? (gained > 0 ? `+${gained} XP` : "Enregistré"),
        });
      }
      if (wrapped.unlocked.length > 0) {
        setModals((current) => [
          ...current,
          ...wrapped.unlocked.map((quest) => ({
            id: `main-${quest.id}-${nowStamp()}`,
            type: "main" as const,
            title: quest.title,
            xp: quest.xp,
          })),
        ]);
      }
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
        if (result.mode === "synced") setLastSync(new Date().toISOString());
        if (result.mode === "synced") {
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
      const loaded = stored ? normalizeState(stored, day) : createInitialState(day, nowStamp());
      const wrapped = withAchievements(loaded, day, nowStamp());
      stateRef.current = wrapped.state;
      const modals = bootModals(wrapped.state, day);
      if (wrapped.unlocked.length > 0) {
        modals.push(
          ...wrapped.unlocked.map((quest) => ({
            id: `main-${quest.id}`,
            type: "main" as const,
            title: quest.title,
            xp: quest.xp,
          })),
        );
      }
      setState(wrapped.state);
      setToday(day);
      setViewDateState(day);
      setReady(true);
      setModals(modals);
      if (!stored || wrapped.unlocked.length > 0) await saveState(wrapped.state);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || !state) return;
    void saveState(state);
    const handle = window.setTimeout(() => void runSyncRef.current(state), 900);
    return () => window.clearTimeout(handle);
  }, [ready, state]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = todayISO();
      setToday((current) => {
        if (current !== next) setViewDateState(next);
        return next;
      });
    }, 30000);
    const onFocus = () => void runSyncRef.current();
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
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user.email ?? null);
    });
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

  const setViewDate = (date: string) => {
    if (!state) return;
    const yesterday = addDays(today, -1);
    if (date !== today && (date !== yesterday || yesterday < state.player.startedOn)) return;
    setViewDateState(date);
  };

  if (!state) return <BootScreen />;

  const derived = derive(state, today);
  const questName = (id: string) => state.quests.find((quest) => quest.id === id)?.title ?? "Quête";
  const api: GameApi = {
      ready,
      state,
      derived,
      today,
      viewDate,
      setViewDate,
      syncStatus,
      syncError,
      lastSync,
      email,
      configured: supabaseConfigured(),
      modals: modals.filter((modal) => {
        if (modal.type === "daily") return state.settings.dailyPopupSeenOn !== today;
        if (modal.type === "report") return state.settings.monthReportSeenFor !== modal.month;
        return true;
      }),
      dismissModal: (id, action) => {
        const current = modals.find((item) => item.id === id);
        if (!current) return;
        if (current.type === "daily") {
          commit((snapshot) => patchSettings(snapshot, { dailyPopupSeenOn: today }, nowStamp()));
        } else if (current.type === "report") {
          commit((snapshot) => patchSettings(snapshot, { monthReportSeenFor: current.month }, nowStamp()));
          if (action === "report") setReportMonth(current.month);
        }
        setModals((list) => list.filter((item) => item.id !== current.id));
      },
      toasts,
      dismissToast: (id) => setToasts((list) => list.filter((item) => item.id !== id)),
      levelUp,
      dismissLevelUp: () => setLevelUp(null),
      reportMonth,
      setReportMonth,
      complete: (questId, value) => {
        commit((snapshot) => setQuestDone(snapshot, questId, viewDateRef.current, value ?? null, nowStamp()), {
          kicker: "QUÊTE TERMINÉE",
          title: questName(questId),
        });
      },
      uncomplete: (questId) => {
        commit((snapshot) => clearQuestDone(snapshot, questId, viewDateRef.current, nowStamp()), {
          kicker: "QUÊTE ROUVERTE",
          title: questName(questId),
          detail: "Tu pourras la valider à nouveau.",
        });
      },
      validateSession: (values) =>
        commit((snapshot) => validateSession(snapshot, viewDateRef.current, values, nowStamp()), {
          kicker: "SÉANCE VALIDÉE",
          title: "Pompes, abdos, jambes, étirements",
        }),
      cancelSession: () =>
        commit((snapshot) => clearSession(snapshot, viewDateRef.current, nowStamp()), {
          kicker: "SÉANCE ROUVERTE",
          title: "Séance du jour",
          detail: "Tu pourras la valider à nouveau.",
        }),
      raiseSessionTargets: () =>
        commit((snapshot) => raiseSessionTargets(snapshot, nowStamp()), {
          kicker: "PROGRESSION",
          title: "Objectifs relevés",
          detail: "La séance de demain sera un peu plus haute.",
        }),
      listenPodcast: (id) =>
        commit((snapshot) => listenPodcast(snapshot, id, viewDateRef.current, nowStamp()), {
          kicker: "PODCAST ÉCOUTÉ",
          title: "Épisode validé",
        }),
      skipPodcast: (id) =>
        commit((snapshot) => skipPodcast(snapshot, id, viewDateRef.current, nowStamp()), {
          kicker: "PODCAST",
          title: "Épisode passé",
          detail: "Le Système en propose un autre.",
        }),
      undoPodcast: () =>
        commit((snapshot) => undoPodcast(snapshot, viewDateRef.current, nowStamp()), {
          kicker: "PODCAST ROUVERT",
          title: "Dernier épisode annulé",
          detail: "Tu pourras le valider à nouveau.",
        }),
      raiseTarget: (questId) => {
        const quest = state.quests.find((item) => item.id === questId);
        const nextTarget = (quest?.target ?? 0) + (quest?.increment || 1);
        commit((snapshot) => bumpTarget(snapshot, questId, nowStamp()), {
          kicker: "OBJECTIF RELEVÉ",
          title: quest?.title ?? "Quête",
          detail: `Prochain palier : ${nextTarget} ${quest?.unit ?? ""}`.trim(),
        });
      },
      saveQuest: (quest) => {
        commit((snapshot) => saveQuestRecord(snapshot, { ...quest, updatedAt: nowStamp() }), {
          kicker: "QUÊTE ENREGISTRÉE",
          title: quest.title,
          detail: "Le Système a mis la fenêtre à jour.",
        });
      },
      removeQuest: (id) => {
        commit((snapshot) => deleteQuest(snapshot, id, nowStamp()), {
          kicker: "QUÊTE RETIRÉE",
          title: questName(id),
          detail: "Elle ne compte plus pour la série.",
        });
      },
      restoreQuests: () => {
        commit((snapshot) => restoreDefaults(snapshot, today, nowStamp()), {
          kicker: "QUÊTES RESTAURÉES",
          title: "Modèles du Système",
          detail: "Les quêtes par défaut manquantes sont revenues.",
        });
      },
      setWakeTime: (value) => commit((snapshot) => patchPlayer(snapshot, { wakeTime: value }, nowStamp())),
      setName: (value) => commit((snapshot) => patchPlayer(snapshot, { name: value.trim() || "Kyllian" }, nowStamp())),
      setCustomTitle: (value) =>
        commit((snapshot) => patchPlayer(snapshot, { customTitle: value?.trim() || null }, nowStamp())),
      setSound: (value) => commit((snapshot) => patchSettings(snapshot, { sound: value }, nowStamp())),
      setYearlyBookGoal: (value) =>
        commit((snapshot) => patchSettings(snapshot, { yearlyBookGoal: Math.max(1, Math.round(value)) }, nowStamp())),
      saveExpense: (expense) =>
        commit((snapshot) => addExpense(snapshot, expense, nowStamp()), {
          kicker: "DÉPENSE NOTÉE",
          title: expense.category,
          detail: "Le rapport du mois s'en souviendra.",
        }),
      deleteExpense: (id) =>
        commit((snapshot) => ({ ...snapshot, expenses: softDeleteById(snapshot.expenses, id, nowStamp()) })),
      saveFixed: (expense) =>
        commit((snapshot) => ({ ...snapshot, fixedExpenses: upsertById(snapshot.fixedExpenses, expense) })),
      stopFixed: (id) =>
        commit((snapshot) => ({
          ...snapshot,
          fixedExpenses: snapshot.fixedExpenses.map((item) =>
            item.id === id ? { ...item, untilMonth: monthOf(today), updatedAt: nowStamp() } : item,
          ),
        })),
      reviveFixed: (id) =>
        commit((snapshot) => ({
          ...snapshot,
          fixedExpenses: snapshot.fixedExpenses.map((item) =>
            item.id === id ? { ...item, untilMonth: null, updatedAt: nowStamp() } : item,
          ),
        })),
      deleteFixed: (id) =>
        commit((snapshot) => ({ ...snapshot, fixedExpenses: softDeleteById(snapshot.fixedExpenses, id, nowStamp()) })),
      setSalary: (month, amount) =>
        commit((snapshot) => ({
          ...snapshot,
          salaries: upsertById(snapshot.salaries, {
            id: month,
            month,
            amount: amount ?? 0,
            updatedAt: nowStamp(),
            deletedAt: amount == null ? nowStamp() : null,
          }),
        })),
      saveSaving: (saving) =>
        commit((snapshot) => addSaving(snapshot, saving), {
          kicker: "ÉPARGNE",
          title: "Mis de côté",
          detail: "La quête principale avance.",
        }),
      deleteSaving: (id) =>
        commit((snapshot) => ({ ...snapshot, savings: softDeleteById(snapshot.savings, id, nowStamp()) })),
      saveGoal: (goal) =>
        commit((snapshot) => addSavingsGoal(snapshot, goal), { kicker: "OBJECTIF D'ÉPARGNE", title: goal.name, detail: "Enregistré" }),
      deleteGoal: (id) =>
        commit((snapshot) => ({
          ...snapshot,
          savingsGoals: softDeleteById(snapshot.savingsGoals, id, nowStamp()),
        })),
      saveCrypto: (buy) =>
        commit((snapshot) => addCryptoBuy(snapshot, buy), {
          kicker: "ETH",
          title: "Achat enregistré",
          detail: "Compté comme un investissement dans le budget du mois.",
        }),
      deleteCrypto: (id) =>
        commit((snapshot) => ({ ...snapshot, cryptoBuys: softDeleteById(snapshot.cryptoBuys, id, nowStamp()) })),
      saveEarning: (earning) =>
        commit(
          (snapshot) =>
            earning.amount > 0
              ? addEarning(snapshot, earning, nowStamp())
              : setQuestDone(snapshot, "vinted-gains", earning.date, 0, nowStamp()),
          { kicker: "GAINS DU JOUR", title: "Vinted" },
        ),
      deleteEarning: (id) =>
        commit((snapshot) => ({ ...snapshot, earnings: softDeleteById(snapshot.earnings, id, nowStamp()) })),
      saveBook: (book) =>
        commit(
          (snapshot) => ({ ...snapshot, books: upsertById(snapshot.books, book) }),
          book.status === "termine"
            ? { kicker: "LIVRE TERMINÉ", title: book.title, detail: "+50 XP · Intelligence +2" }
            : { kicker: "BIBLIOTHÈQUE", title: book.title, detail: "Le livre est dans la fenêtre." },
        ),
      deleteBook: (id) => commit((snapshot) => ({ ...snapshot, books: softDeleteById(snapshot.books, id, nowStamp()) })),
      saveBudget: (budget) =>
        commit((snapshot) => ({ ...snapshot, categoryBudgets: upsertById(snapshot.categoryBudgets, budget) })),
      deleteBudget: (id) =>
        commit((snapshot) => ({
          ...snapshot,
          categoryBudgets: softDeleteById(snapshot.categoryBudgets, id, nowStamp()),
        })),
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
        const email = mail.trim();
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}${BASE_PATH}/` },
        });
        if (error) throw new Error(frenchAuthError(error.message));
        if (!data.session) {
          return "Un email de confirmation vient d'être envoyé. Ouvre-le, clique le lien, puis reviens ici et connecte-toi avec le même email et le même mot de passe.";
        }
        setEmail(email);
        await runSyncRef.current(stateRef.current ?? undefined);
        return "Compte créé. Connecte le même email sur l'autre appareil pour partager le coffre.";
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
        pushToast({ kicker: "COFFRE", title: "Appareil envoyé", detail: "Le coffre distant a été remplacé." });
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
        pushToast({ kicker: "COFFRE", title: "Données récupérées", detail: "Cet appareil affiche le coffre distant." });
      },
      exportJson: () => {
        const current = stateRef.current;
        if (!current) return;
        const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `systeme-kyllian-${today}.json`;
        link.click();
        URL.revokeObjectURL(url);
      },
      importJson: async (file) => {
        const parsed = JSON.parse(await file.text()) as unknown;
        commit(
          (snapshot) => mergeStates(snapshot, normalizeState(parsed, todayRef.current)),
          { kicker: "SAUVEGARDE", title: "Import fusionné", detail: "Les deux versions ont été réunies." },
        );
      },
      canInstall: Boolean(installEvent),
      promptInstall: async () => {
        if (!installEvent) return;
        await installEvent.prompt();
        setInstallEvent(null);
      },
    standalone,
  };

  return <GameContext.Provider value={api}>{children}</GameContext.Provider>;
}

export function useGame(): GameApi {
  const value = useContext(GameContext);
  if (!value) throw new Error("Le Système n'est pas prêt.");
  return value;
}

export function BootScreen() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="sys-panel w-full max-w-md text-center">
        <span className="sys-corner tl" />
        <span className="sys-corner tr" />
        <span className="sys-corner bl" />
        <span className="sys-corner br" />
        <p className="sys-kicker">Système</p>
        <h1 className="sys-title mt-2 text-2xl">Initialisation</h1>
        <p className="mt-3 text-sm text-sys-dim">Chargement de tes quêtes…</p>
      </div>
    </div>
  );
}

declare global {
  interface Navigator {
    standalone?: boolean;
  }
}
