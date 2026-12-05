import type { AppState, PlayerProfile, Settings } from "@/lib/types";

function mergeById<T extends { id: string; updatedAt: string }>(a: T[], b: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of [...a, ...b]) {
    const previous = map.get(item.id);
    if (!previous || item.updatedAt > previous.updatedAt) map.set(item.id, item);
  }
  return [...map.values()].sort((left, right) => left.id.localeCompare(right.id));
}

function later(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return a >= b ? a : b;
}

function mergePlayer(a: PlayerProfile, b: PlayerProfile): PlayerProfile {
  const newer = a.updatedAt >= b.updatedAt ? a : b;
  return {
    ...newer,
    startedOn: a.startedOn <= b.startedOn ? a.startedOn : b.startedOn,
  };
}

function mergeSettings(a: Settings, b: Settings): Settings {
  const newer = a.updatedAt >= b.updatedAt ? a : b;
  return {
    ...newer,
    dailyPopupSeenOn: later(a.dailyPopupSeenOn, b.dailyPopupSeenOn),
    penaltySeenOn: later(a.penaltySeenOn, b.penaltySeenOn),
    monthReportSeenFor: later(a.monthReportSeenFor, b.monthReportSeenFor),
  };
}

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => stable(item)).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export function sameState(a: AppState, b: AppState): boolean {
  return stable(a) === stable(b);
}

export function mergeStates(local: AppState, remote: AppState): AppState {
  return {
    version: 1,
    player: mergePlayer(local.player, remote.player),
    settings: mergeSettings(local.settings, remote.settings),
    quests: mergeById(local.quests, remote.quests),
    completions: mergeById(local.completions, remote.completions),
    fixedExpenses: mergeById(local.fixedExpenses, remote.fixedExpenses),
    expenses: mergeById(local.expenses, remote.expenses),
    salaries: mergeById(local.salaries, remote.salaries),
    savings: mergeById(local.savings, remote.savings),
    savingsGoals: mergeById(local.savingsGoals ?? [], remote.savingsGoals ?? []),
    earnings: mergeById(local.earnings, remote.earnings),
    cryptoBuys: mergeById(local.cryptoBuys ?? [], remote.cryptoBuys ?? []),
    books: mergeById(local.books, remote.books),
    podcastLog: mergeById(local.podcastLog ?? [], remote.podcastLog ?? []),
    categoryBudgets: mergeById(local.categoryBudgets, remote.categoryBudgets),
    achievements: mergeById(local.achievements, remote.achievements),
  };
}
