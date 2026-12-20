import {
  STATE_VERSION,
  type AccountBalance,
  type AppState,
  type Meta,
  type PersoDayLog,
  type PersoState,
  type Profile,
  type Settings,
} from "@/lib/types";

function mergeById<T extends { id: string; updatedAt: string }>(a: T[], b: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of [...a, ...b]) {
    const previous = map.get(item.id);
    if (!previous || item.updatedAt > previous.updatedAt) map.set(item.id, item);
  }
  return [...map.values()].sort((left, right) => left.id.localeCompare(right.id));
}

function mergeDayLogs(a: PersoDayLog[], b: PersoDayLog[]): PersoDayLog[] {
  const map = new Map<string, PersoDayLog>();
  for (const item of [...a, ...b]) {
    const previous = map.get(item.date);
    if (!previous || item.updatedAt > previous.updatedAt) map.set(item.date, item);
  }
  return [...map.values()].sort((left, right) => left.date.localeCompare(right.date));
}

function mergePerso(a: PersoState, b: PersoState): PersoState {
  const targetNewer = a.targetWeightUpdatedAt >= b.targetWeightUpdatedAt ? a : b;
  return {
    exercises: mergeById(a.exercises, b.exercises),
    healthHabits: mergeById(a.healthHabits ?? [], b.healthHabits ?? []),
    dailyLogs: mergeDayLogs(a.dailyLogs, b.dailyLogs),
    careEvents: mergeById(a.careEvents, b.careEvents),
    weights: mergeById(a.weights, b.weights),
    targetWeight: targetNewer.targetWeight,
    targetWeightUpdatedAt: targetNewer.targetWeightUpdatedAt,
  };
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

/** Garde le marqueur le plus ancien : dès qu'un appareil a fait la migration, tous la considèrent faite. */
function mergeMeta(a: Meta | undefined, b: Meta | undefined): Meta | undefined {
  const seeds = [a?.seedFixed2026_12, b?.seedFixed2026_12].filter((v): v is string => Boolean(v)).sort();
  const income = [a?.seedIncomeBalance2026_12, b?.seedIncomeBalance2026_12].filter((v): v is string => Boolean(v)).sort();
  const meta: Meta = { ...(b ?? {}), ...(a ?? {}) };
  if (seeds.length) meta.seedFixed2026_12 = seeds[0];
  if (income.length) meta.seedIncomeBalance2026_12 = income[0];
  const wife = [a?.seedWifeIncome2027_01, b?.seedWifeIncome2027_01].filter((v): v is string => Boolean(v)).sort();
  if (wife.length) meta.seedWifeIncome2027_01 = wife[0];
  const salary = [a?.seedSalary2027_01, b?.seedSalary2027_01].filter((v): v is string => Boolean(v)).sort();
  if (salary.length) meta.seedSalary2027_01 = salary[0];
  const moves = [a?.balanceMovesFrom2026_12, b?.balanceMovesFrom2026_12].filter((v): v is string => Boolean(v)).sort();
  if (moves.length) meta.balanceMovesFrom2026_12 = moves[0];
  const wifeFixed = [a?.seedWifeIntoFixed2027_01, b?.seedWifeIntoFixed2027_01].filter((v): v is string => Boolean(v)).sort();
  if (wifeFixed.length) meta.seedWifeIntoFixed2027_01 = wifeFixed[0];
  const portfolio = [a?.seedPortfolio2026_12, b?.seedPortfolio2026_12].filter((v): v is string => Boolean(v)).sort();
  if (portfolio.length) meta.seedPortfolio2026_12 = portfolio[0];
  return Object.keys(meta).length ? meta : undefined;
}

function mergeBalance(a: AccountBalance | null | undefined, b: AccountBalance | null | undefined): AccountBalance | null | undefined {
  if (!a) return b;
  if (!b) return a;
  return a.updatedAt >= b.updatedAt ? a : b;
}

export function sameState(a: AppState, b: AppState): boolean {
  return stable(a) === stable(b);
}

export function mergeStates(local: AppState, remote: AppState): AppState {
  return {
    version: STATE_VERSION,
    ...(mergeMeta(local.meta, remote.meta) ? { meta: mergeMeta(local.meta, remote.meta) } : {}),
    profile: mergeProfile(local.profile, remote.profile),
    settings: mergeSettings(local.settings, remote.settings),
    categories: mergeById(local.categories, remote.categories),
    salaries: mergeById(local.salaries, remote.salaries),
    ...(local.recurringIncomes || remote.recurringIncomes
      ? { recurringIncomes: mergeById(local.recurringIncomes ?? [], remote.recurringIncomes ?? []) }
      : {}),
    ...(local.balance || remote.balance ? { balance: mergeBalance(local.balance, remote.balance) ?? null } : {}),
    fixedExpenses: mergeById(local.fixedExpenses, remote.fixedExpenses),
    expenses: mergeById(local.expenses, remote.expenses),
    projects: mergeById(local.projects, remote.projects),
    contributions: mergeById(local.contributions, remote.contributions),
    versements: mergeById(local.versements, remote.versements),
    ...(local.holdings || remote.holdings
      ? { holdings: mergeById(local.holdings ?? [], remote.holdings ?? []) }
      : {}),
    perso: mergePerso(local.perso, remote.perso),
  };
}
