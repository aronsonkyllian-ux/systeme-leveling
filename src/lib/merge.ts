import { STATE_VERSION, type AppState, type Profile, type Settings } from "@/lib/types";

function mergeById<T extends { id: string; updatedAt: string }>(a: T[], b: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of [...a, ...b]) {
    const previous = map.get(item.id);
    if (!previous || item.updatedAt > previous.updatedAt) map.set(item.id, item);
  }
  return [...map.values()].sort((left, right) => left.id.localeCompare(right.id));
}

function mergeProfile(a: Profile, b: Profile): Profile {
  const newer = a.updatedAt >= b.updatedAt ? a : b;
  return { ...newer, startedOn: a.startedOn <= b.startedOn ? a.startedOn : b.startedOn };
}

function mergeSettings(a: Settings, b: Settings): Settings {
  return a.updatedAt >= b.updatedAt ? a : b;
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
    version: STATE_VERSION,
    profile: mergeProfile(local.profile, remote.profile),
    settings: mergeSettings(local.settings, remote.settings),
    categories: mergeById(local.categories, remote.categories),
    salaries: mergeById(local.salaries, remote.salaries),
    fixedExpenses: mergeById(local.fixedExpenses, remote.fixedExpenses),
    expenses: mergeById(local.expenses, remote.expenses),
    projects: mergeById(local.projects, remote.projects),
    contributions: mergeById(local.contributions, remote.contributions),
    versements: mergeById(local.versements, remote.versements),
    vintedSales: mergeById(local.vintedSales, remote.vintedSales),
  };
}
