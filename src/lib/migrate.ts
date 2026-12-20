import { categoryId, defaultCategories, defaultHealthHabits, defaultPersoExercises, defaultPersoState, defaultProjects, defaultSettings, SEED_STAMP } from "@/lib/defaults";
import { roundMoney } from "@/lib/format";
import {
  PROJECT_IDS,
  STATE_VERSION,
  type AccountBalance,
  type AppState,
  type Bucket,
  type Category,
  type Contribution,
  type Expense,
  type FixedExpense,
  type Holding,
  type HoldingKind,
  type Meta,
  type Project,
  type RecurringIncome,
  type ProjectKind,
  type Salary,
  type Settings,
  type Useful,
  type Versement,
  type VersementAccount,
  type PersoCareEvent,
  type PersoCareKind,
  type PersoDayLog,
  type PersoExercise,
  type PersoHabit,
  type PersoState,
  type WeightEntry,
} from "@/lib/types";

type Row = Record<string, unknown>;

function rec(value: unknown): Row {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Row) : {};
}

function rows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === "object").map(rec) : [];
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function money(value: unknown): number {
  const parsed = num(value);
  return parsed == null ? 0 : roundMoney(parsed);
}

function optMoney(value: unknown): number | null {
  const parsed = num(value);
  return parsed == null ? null : roundMoney(parsed);
}

function stamp(value: unknown): string {
  return str(value, SEED_STAMP) || SEED_STAMP;
}

function deleted(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function isDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}$/.test(value);
}

function useful(value: unknown): Useful {
  return value === "utile" || value === "inutile" ? value : "neutre";
}

function bucket(value: unknown): Bucket {
  return value === "besoins" || value === "epargne" ? value : "envies";
}

function clampDay(value: unknown, fallback: number | null): number | null {
  const parsed = num(value);
  if (parsed == null) return fallback;
  return Math.min(31, Math.max(1, Math.round(parsed)));
}

function readSalary(row: Row): Salary | null {
  const month = isMonth(row.month) ? row.month : isMonth(row.id) ? row.id : null;
  if (!month) return null;
  return { id: month, month, amount: money(row.amount), updatedAt: stamp(row.updatedAt), deletedAt: deleted(row.deletedAt) };
}

function readFixed(row: Row, today: string): FixedExpense | null {
  const id = str(row.id);
  if (!id) return null;
  const category = str(row.category, "Autre") || "Autre";
  const kind = row.kind === "abonnement" || row.kind === "fixe" ? row.kind : category === "Abonnements" ? "abonnement" : "fixe";
  return {
    id,
    name: str(row.name, "Charge") || "Charge",
    amount: money(row.amount),
    category,
    kind,
    debitDay: clampDay(row.debitDay, null),
    fromMonth: isMonth(row.fromMonth) ? row.fromMonth : today.slice(0, 7),
    untilMonth: isMonth(row.untilMonth) ? row.untilMonth : null,
    updatedAt: stamp(row.updatedAt),
    deletedAt: deleted(row.deletedAt),
  };
}

function readExpense(row: Row): Expense | null {
  const id = str(row.id);
  if (!id || !isDate(row.date)) return null;
  return {
    id,
    date: row.date,
    amount: money(row.amount),
    category: str(row.category, "Autre") || "Autre",
    note: str(row.note),
    useful: useful(row.useful),
    updatedAt: stamp(row.updatedAt),
    deletedAt: deleted(row.deletedAt),
  };
}

function readCategory(row: Row, index: number): Category | null {
  const name = str(row.name).trim();
  if (!name) return null;
  return {
    id: str(row.id) || categoryId(name),
    name,
    icon: str(row.icon, "autre") || "autre",
    bucket: bucket(row.bucket),
    cap: optMoney(row.cap),
    sort: num(row.sort) ?? (index + 1) * 10,
    updatedAt: stamp(row.updatedAt),
    deletedAt: deleted(row.deletedAt),
  };
}

function readProject(row: Row, today: string, index: number): Project | null {
  const id = str(row.id);
  if (!id) return null;
  const kind: ProjectKind = row.kind === "vacances" || row.kind === "urgence" ? row.kind : "autre";
  const target = optMoney(row.target);
  return {
    id,
    name: str(row.name, "Projet") || "Projet",
    kind,
    target: target != null && target > 0 ? target : null,
    deadline: isDate(row.deadline) ? row.deadline : null,
    createdOn: isDate(row.createdOn) ? row.createdOn : today,
    sort: num(row.sort) ?? 100 + index,
    updatedAt: stamp(row.updatedAt),
    deletedAt: deleted(row.deletedAt),
  };
}

function readContribution(row: Row, fallbackProject: string): Contribution | null {
  const id = str(row.id);
  if (!id || !isDate(row.date)) return null;
  return {
    id,
    projectId: str(row.projectId) || str(row.goalId) || fallbackProject,
    date: row.date,
    amount: money(row.amount),
    note: str(row.note),
    updatedAt: stamp(row.updatedAt),
    deletedAt: deleted(row.deletedAt),
  };
}

function readVersement(row: Row): Versement | null {
  const id = str(row.id);
  if (!id || !isDate(row.date)) return null;
  const account: VersementAccount = row.account === "trade-republic" ? "trade-republic" : "crypto";
  return {
    id,
    date: row.date,
    account,
    amount: money(row.amount),
    note: str(row.note),
    updatedAt: stamp(row.updatedAt),
    deletedAt: deleted(row.deletedAt),
  };
}

function readPersoExercise(row: Row, fallback: PersoExercise): PersoExercise {
  const name = str(row.name, fallback.name) || fallback.name;
  const detail = str(row.detail, fallback.detail);
  return { id: fallback.id, name, detail, updatedAt: stamp(row.updatedAt) };
}

function readPersoDayLog(row: Row): PersoDayLog | null {
  if (!isDate(row.date)) return null;
  const done = Array.isArray(row.done)
    ? [...new Set(row.done.filter((item): item is string => typeof item === "string" && item.trim().length > 0))].sort()
    : [];
  return { date: row.date, done, updatedAt: stamp(row.updatedAt) };
}

function readCareEvent(row: Row): PersoCareEvent | null {
  const id = str(row.id);
  const kind = row.kind;
  if (!id || !isDate(row.date)) return null;
  if (kind !== "shave" && kind !== "car-interior" && kind !== "car-exterior") return null;
  return {
    id,
    kind: kind as PersoCareKind,
    date: row.date,
    updatedAt: stamp(row.updatedAt),
    deletedAt: deleted(row.deletedAt),
  };
}

function readWeight(row: Row): WeightEntry | null {
  const id = str(row.id);
  const kg = num(row.kg);
  if (!id || !isDate(row.date) || kg == null || kg < 25 || kg > 250) return null;
  return {
    id,
    date: row.date,
    kg: Math.round(kg * 10) / 10,
    updatedAt: stamp(row.updatedAt),
    deletedAt: deleted(row.deletedAt),
  };
}

function readHabit(row: Row, index: number): PersoHabit | null {
  const id = str(row.id);
  const name = str(row.name).trim();
  if (!id || !name) return null;
  const order = num(row.order);
  return {
    id,
    name,
    detail: str(row.detail),
    order: order == null ? index : order,
    updatedAt: stamp(row.updatedAt),
    deletedAt: deleted(row.deletedAt),
  };
}

function readPerso(value: unknown): PersoState {
  const defaults = defaultPersoState();
  if (!value || typeof value !== "object" || Array.isArray(value)) return defaults;
  const row = rec(value);
  const rawEx = rows(row.exercises);
  const exercises = defaultPersoExercises().map((fallback) => {
    const found = rawEx.find((item) => str(item.id) === fallback.id);
    return found ? readPersoExercise(found, fallback) : fallback;
  });
  const rawTarget = num(row.targetWeight);
  const targetWeight = rawTarget != null && rawTarget >= 25 && rawTarget <= 250 ? Math.round(rawTarget * 10) / 10 : null;
  const healthHabits = Array.isArray(row.healthHabits)
    ? compact(rows(row.healthHabits).map(readHabit))
    : defaultHealthHabits();
  return {
    exercises,
    healthHabits,
    dailyLogs: compact(rows(row.dailyLogs).map(readPersoDayLog)),
    careEvents: compact(rows(row.careEvents).map(readCareEvent)),
    weights: compact(rows(row.weights).map(readWeight)),
    targetWeight,
    targetWeightUpdatedAt: stamp(row.targetWeightUpdatedAt),
  };
}

function readSettings(value: unknown): Settings {
  const row = rec(value);
  const base = defaultSettings();
  const planned = rec(row.planned);
  return {
    payDay: clampDay(row.payDay, base.payDay) ?? base.payDay,
    planned: {
      tradeRepublic: Math.max(0, money(planned.tradeRepublic)),
      crypto: Math.max(0, money(planned.crypto)),
      projects: Math.max(0, money(planned.projects)),
    },
    updatedAt: str(row.updatedAt) || base.updatedAt,
    ...(num(row.monthlySalary) != null && isMonth(row.salaryFromMonth)
      ? { monthlySalary: Math.max(0, money(row.monthlySalary)), salaryFromMonth: row.salaryFromMonth }
      : {}),
  };
}

function compact<T>(list: (T | null)[]): T[] {
  return list.filter((item): item is T => item != null);
}

/** Ajoute ce qui manque : catégories et projets par défaut, catégories utilisées par les données. */
function complete(state: AppState, today: string): AppState {
  const categories = [...state.categories];
  const known = new Set(categories.map((item) => item.id));
  const names = new Set(categories.map((item) => item.name.toLowerCase()));
  for (const item of defaultCategories()) {
    if (!known.has(item.id) && !names.has(item.name.toLowerCase())) {
      categories.push(item);
      known.add(item.id);
      names.add(item.name.toLowerCase());
    }
  }
  const used = [...state.expenses.map((item) => item.category), ...state.fixedExpenses.map((item) => item.category)];
  for (const name of used) {
    if (!name || names.has(name.toLowerCase())) continue;
    categories.push({
      id: categoryId(name),
      name,
      icon: "autre",
      bucket: "envies",
      cap: null,
      sort: 500 + categories.length,
      updatedAt: SEED_STAMP,
      deletedAt: null,
    });
    names.add(name.toLowerCase());
  }
  const projects = [...state.projects];
  const projectIds = new Set(projects.map((item) => item.id));
  for (const item of defaultProjects(today)) if (!projectIds.has(item.id)) projects.push(item);
  return { ...state, categories, projects };
}

export function createInitialState(today: string, now: string): AppState {
  return complete(
    {
      version: STATE_VERSION,
      profile: { name: "Kyllian", startedOn: today, updatedAt: now },
      settings: defaultSettings(),
      categories: defaultCategories(),
      salaries: [],
      fixedExpenses: [],
      expenses: [],
      projects: defaultProjects(today),
      contributions: [],
      versements: [],
      perso: defaultPersoState(),
    },
    today,
  );
}

function readMeta(value: unknown): Meta | undefined {
  const row = rec(value);
  const seed = str(row.seedFixed2026_12);
  const income = str(row.seedIncomeBalance2026_12);
  const meta: Meta = {};
  if (seed) meta.seedFixed2026_12 = seed;
  if (income) meta.seedIncomeBalance2026_12 = income;
  const wife = str(row.seedWifeIncome2027_01);
  if (wife) meta.seedWifeIncome2027_01 = wife;
  const salary = str(row.seedSalary2027_01);
  if (salary) meta.seedSalary2027_01 = salary;
  const moves = str(row.balanceMovesFrom2026_12);
  if (moves) meta.balanceMovesFrom2026_12 = moves;
  const wifeFixed = str(row.seedWifeIntoFixed2027_01);
  if (wifeFixed) meta.seedWifeIntoFixed2027_01 = wifeFixed;
  const portfolio = str(row.seedPortfolio2026_12);
  if (portfolio) meta.seedPortfolio2026_12 = portfolio;
  return Object.keys(meta).length ? meta : undefined;
}

function readIncome(row: Row, today: string): RecurringIncome | null {
  const id = str(row.id);
  if (!id) return null;
  return {
    id,
    name: str(row.name, "Rentrée") || "Rentrée",
    amount: Math.max(0, money(row.amount)),
    day: clampDay(row.day, null),
    fromMonth: isMonth(row.fromMonth) ? row.fromMonth : today.slice(0, 7),
    untilMonth: isMonth(row.untilMonth) ? row.untilMonth : null,
    updatedAt: stamp(row.updatedAt),
    deletedAt: deleted(row.deletedAt),
  };
}

function readHolding(row: Row): Holding | null {
  const id = str(row.id);
  const ticker = str(row.ticker).trim().toUpperCase();
  const quantity = num(row.quantity);
  const avgPriceEur = num(row.avgPriceEur);
  if (!id || !ticker || quantity == null || quantity <= 0 || avgPriceEur == null || avgPriceEur < 0) return null;
  const kind: HoldingKind = row.kind === "crypto" ? "crypto" : "stock";
  return {
    id,
    ticker,
    name: str(row.name, ticker) || ticker,
    kind,
    account: str(row.account, kind === "crypto" ? "OKX" : "Trade Republic") || (kind === "crypto" ? "OKX" : "Trade Republic"),
    quantity: Math.round(quantity * 1e8) / 1e8,
    avgPriceEur: Math.round(avgPriceEur * 10000) / 10000,
    boughtOn: isDate(row.boughtOn) ? row.boughtOn : null,
    updatedAt: stamp(row.updatedAt),
    deletedAt: deleted(row.deletedAt),
  };
}

function readBalance(value: unknown): AccountBalance | null {
  if (!value || typeof value !== "object") return null;
  const row = rec(value);
  const amount = num(row.amount);
  if (amount == null || !isDate(row.date)) return null;
  return { amount: roundMoney(amount), date: row.date, updatedAt: stamp(row.updatedAt) };
}

function extraMoney(row: Row, today: string): Partial<AppState> {
  const extra: Partial<AppState> = {};
  if (Array.isArray(row.recurringIncomes)) extra.recurringIncomes = compact(rows(row.recurringIncomes).map((item) => readIncome(item, today)));
  if (Array.isArray(row.holdings)) extra.holdings = compact(rows(row.holdings).map(readHolding));
  const balance = readBalance(row.balance);
  if (balance) extra.balance = balance;
  return extra;
}

function readCurrent(row: Row, today: string): AppState {
  const profile = rec(row.profile);
  const state: AppState = {
    version: STATE_VERSION,
    ...(readMeta(row.meta) ? { meta: readMeta(row.meta) } : {}),
    profile: {
      name: str(profile.name, "Kyllian") || "Kyllian",
      startedOn: isDate(profile.startedOn) ? profile.startedOn : today,
      updatedAt: stamp(profile.updatedAt),
    },
    settings: readSettings(row.settings),
    categories: compact(rows(row.categories).map(readCategory)),
    salaries: compact(rows(row.salaries).map(readSalary)),
    fixedExpenses: compact(rows(row.fixedExpenses).map((item) => readFixed(item, today))),
    expenses: compact(rows(row.expenses).map(readExpense)),
    projects: compact(rows(row.projects).map((item, index) => readProject(item, today, index))),
    contributions: compact(rows(row.contributions).map((item) => readContribution(item, PROJECT_IDS.epargne))),
    versements: compact(rows(row.versements).map(readVersement)),
    perso: readPerso(row.perso),
    ...extraMoney(row, today),
  };
  return complete(state, today);
}

/** Convertit l'ancienne application (version 1, quêtes et XP) en tableau de bord. */
export function migrateLegacy(row: Row, today: string): AppState {
  const player = rec(row.player);
  const startedOn = isDate(player.startedOn) ? player.startedOn : today;
  const base = createInitialState(today, stamp(player.updatedAt));

  const categories = base.categories.map((item) => ({ ...item }));
  for (const budget of rows(row.categoryBudgets)) {
    if (deleted(budget.deletedAt)) continue;
    const name = str(budget.category);
    const amount = optMoney(budget.amount);
    if (!name || amount == null) continue;
    let target = categories.find((item) => item.name.toLowerCase() === name.toLowerCase());
    if (!target) {
      target = { id: categoryId(name), name, icon: "autre", bucket: "envies", cap: null, sort: 500 + categories.length, updatedAt: SEED_STAMP, deletedAt: null };
      categories.push(target);
    }
    target.cap = amount > 0 ? amount : null;
    target.updatedAt = stamp(budget.updatedAt);
  }

  const goals = rows(row.savingsGoals);
  const projects: Project[] = [...base.projects];
  goals.forEach((goal, index) => {
    const project = readProject({ ...goal, kind: "autre", deadline: null, sort: 100 + index }, today, index);
    if (project) projects.push(project);
  });
  const goalIds = new Set(goals.map((goal) => str(goal.id)));

  const contributions: Contribution[] = [];
  let needsFree = false;
  for (const saving of rows(row.savings)) {
    const goalId = str(saving.goalId);
    const projectId = goalId && goalIds.has(goalId) ? goalId : PROJECT_IDS.epargne;
    const contribution = readContribution({ ...saving, projectId }, PROJECT_IDS.epargne);
    if (!contribution) continue;
    if (projectId === PROJECT_IDS.epargne && !contribution.deletedAt) needsFree = true;
    contributions.push(contribution);
  }
  if (needsFree) {
    projects.push({
      id: PROJECT_IDS.epargne,
      name: "Épargne libre",
      kind: "autre",
      target: null,
      deadline: null,
      createdOn: startedOn,
      sort: 90,
      updatedAt: SEED_STAMP,
      deletedAt: null,
    });
  }

  const versements: Versement[] = compact(
    rows(row.cryptoBuys).map((buy) =>
      readVersement({
        id: buy.id,
        date: buy.date,
        account: "crypto",
        amount: buy.amountEur,
        note: str(buy.note) || "Achat ETH",
        updatedAt: buy.updatedAt,
        deletedAt: buy.deletedAt,
      }),
    ),
  );

  return complete(
    {
      ...base,
      profile: { name: str(player.name, "Kyllian") || "Kyllian", startedOn, updatedAt: stamp(player.updatedAt) },
      categories,
      salaries: compact(rows(row.salaries).map(readSalary)),
      fixedExpenses: compact(rows(row.fixedExpenses).map((item) => readFixed(item, today))),
      expenses: compact(rows(row.expenses).map(readExpense)),
      projects,
      contributions,
      versements,
      perso: defaultPersoState(),
    },
    today,
  );
}

export function normalizeState(input: unknown, today: string): AppState {
  const row = rec(input);
  if (Object.keys(row).length === 0) return createInitialState(today, SEED_STAMP);
  if (num(row.version) === STATE_VERSION) return readCurrent(row, today);
  return migrateLegacy(row, today);
}
