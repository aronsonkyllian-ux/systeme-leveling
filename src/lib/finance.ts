import { daysInMonth, monthOf, shiftMonth } from "@/lib/dates";
import { formatEUR, formatPercent, roundMoney } from "@/lib/format";
import {
  BUCKET_TARGETS,
  type AppState,
  type Bucket,
  type Category,
  type Expense,
  type FixedExpense,
  type Project,
  type VersementAccount,
} from "@/lib/types";

export function alive<T extends { deletedAt: string | null }>(items: T[]): T[] {
  return items.filter((item) => !item.deletedAt);
}

function sum(values: number[]): number {
  return roundMoney(values.reduce((total, value) => total + value, 0));
}

export function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((entry) => entry.id === item.id)
    ? list.map((entry) => (entry.id === item.id ? item : entry))
    : [...list, item];
}

export function softDeleteById<T extends { id: string; updatedAt: string; deletedAt: string | null }>(
  list: T[],
  id: string,
  now: string,
): T[] {
  return list.map((item) => (item.id === id ? { ...item, deletedAt: now, updatedAt: now } : item));
}

export function activeCategories(state: AppState): Category[] {
  return alive(state.categories).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "fr"));
}

export function categoryFor(state: AppState, name: string): Category | undefined {
  const lower = name.toLowerCase();
  return alive(state.categories).find((item) => item.name.toLowerCase() === lower);
}

export function fixedApplies(expense: FixedExpense, month: string): boolean {
  if (expense.deletedAt) return false;
  if (expense.fromMonth > month) return false;
  if (expense.untilMonth && expense.untilMonth < month) return false;
  return true;
}

export function salaryFor(state: AppState, month: string): number | null {
  const from = state.settings.salaryFromMonth;
  // Avant le début du salaire habituel (décembre 2026 : le salaire arrive le 3 janvier), une paye saisie ne compte pas.
  if (from && month < from) return null;
  const row = state.salaries.find((item) => item.month === month);
  // Une paye saisie (ou retirée) pour le mois prime sur le salaire habituel.
  if (row) return row.deletedAt ? null : row.amount;
  const usual = state.settings.monthlySalary;
  if (usual != null && usual > 0 && from && month >= from) return usual;
  return null;
}

export function incomeApplies(income: { deletedAt: string | null; fromMonth: string; untilMonth: string | null }, month: string): boolean {
  if (income.deletedAt) return false;
  if (income.fromMonth > month) return false;
  if (income.untilMonth && income.untilMonth < month) return false;
  return true;
}

export function activeIncomes(state: AppState, month: string) {
  return alive(state.recurringIncomes ?? []).filter((item) => incomeApplies(item, month));
}

export function recurringIncomeFor(state: AppState, month: string): number {
  return sum(activeIncomes(state, month).map((item) => item.amount));
}

function clampMonthDay(month: string, day: number): string {
  return `${month}-${String(Math.min(day, daysInMonth(month))).padStart(2, "0")}`;
}

function monthsBetween(from: string, to: string): string[] {
  const list: string[] = [];
  for (let month = from; month <= to && list.length < 240; month = shiftMonth(month, 1)) list.push(month);
  return list;
}

export interface CurrentBalance {
  /** Solde relevé. */
  balance: number;
  date: string;
  /** Solde actuel estimé aujourd'hui. */
  current: number;
}

/** Dernier mois dont les charges fixes sont déjà comprises dans le solde de départ (17 déc. 2026). */
const FIXED_ALREADY_IN_BALANCE_UNTIL = "2026-12";

/**
 * Solde actuel = solde relevé
 *   − dépenses, versements (Trade Republic, crypto) et mises de côté dans les projets,
 *     datés du jour du solde (seulement s'ils ont été saisis après le relevé) jusqu'à aujourd'hui,
 *     ou après le jour du solde ;
 *   + paye les jours de paye après la date du solde ;
 *   + rentrées récurrentes à leur jour d'arrivée (le 1er sans jour), après la date du solde ;
 *   − charges fixes à partir de janvier 2027, à leur jour de prélèvement (le 1er sans jour).
 * Rien de daté après aujourd'hui n'est compté.
 */
export function currentBalance(state: AppState, today: string): CurrentBalance | null {
  const balance = state.balance;
  if (!balance) return null;
  const entered = (item: { date: string; updatedAt: string }) => {
    if (item.date > today) return false;
    if (item.date > balance.date) return true;
    if (item.date !== balance.date) return false;
    const fix = state.meta?.balanceMovesFrom2026_12;
    const cutoff = fix && fix > balance.updatedAt ? fix : balance.updatedAt;
    return item.updatedAt > cutoff;
  };
  // Versements et mises de côté datés du jour du solde : seulement ceux saisis après la correction du 17 décembre
  // (ou après une mise à jour manuelle du solde), pour ne pas retirer deux fois ce qui était déjà dans le relevé.
  const enteredMove = (item: { date: string; updatedAt: string }) => {
    if (item.date > today) return false;
    if (item.date > balance.date) return true;
    if (item.date !== balance.date) return false;
    const fix = state.meta?.balanceMovesFrom2026_12;
    const cutoff = fix && fix > balance.updatedAt ? fix : balance.updatedAt;
    return item.updatedAt > cutoff;
  };
  const out = roundMoney(
    sum(alive(state.expenses).filter(entered).map((item) => item.amount)) +
      sum(alive(state.versements).filter(enteredMove).map((item) => item.amount)) +
      sum(alive(state.contributions).filter(enteredMove).map((item) => item.amount)),
  );
  const arrived = (date: string) => date > balance.date && date <= today;
  let income = 0;
  let fixed = 0;
  for (const month of monthsBetween(monthOf(balance.date), monthOf(today))) {
    if (arrived(clampMonthDay(month, state.settings.payDay))) income += salaryFor(state, month) ?? 0;
    for (const item of activeIncomes(state, month)) {
      if (arrived(clampMonthDay(month, item.day ?? 1))) income += item.amount;
    }
    if (month <= FIXED_ALREADY_IN_BALANCE_UNTIL) continue;
    for (const item of alive(state.fixedExpenses).filter((entry) => fixedApplies(entry, month))) {
      if (arrived(clampMonthDay(month, item.debitDay ?? 1))) fixed += item.amount;
    }
  }
  return {
    balance: balance.amount,
    date: balance.date,
    current: roundMoney(balance.amount - out + income - fixed),
  };
}

export interface MonthTotals {
  month: string;
  salary: number | null;
  /** Rentrées récurrentes du mois (hors paye). */
  extraIncome: number;
  /** Paye + rentrées récurrentes. */
  income: number;
  fixed: number;
  subscriptions: number;
  fixedTotal: number;
  variable: number;
  spending: number;
  tradeRepublic: number;
  crypto: number;
  versements: number;
  contributions: number;
  saved: number;
}

export function monthTotals(state: AppState, month: string): MonthTotals {
  const salary = salaryFor(state, month);
  const fixedRows = alive(state.fixedExpenses).filter((item) => fixedApplies(item, month));
  const fixed = sum(fixedRows.filter((item) => item.kind !== "abonnement").map((item) => item.amount));
  const subscriptions = sum(fixedRows.filter((item) => item.kind === "abonnement").map((item) => item.amount));
  const variable = sum(alive(state.expenses).filter((item) => monthOf(item.date) === month).map((item) => item.amount));
  const versementsOf = (account: VersementAccount) =>
    sum(
      alive(state.versements)
        .filter((item) => item.account === account && monthOf(item.date) === month)
        .map((item) => item.amount),
    );
  const tradeRepublic = versementsOf("trade-republic");
  const crypto = versementsOf("crypto");
  const contributions = sum(
    alive(state.contributions).filter((item) => monthOf(item.date) === month).map((item) => item.amount),
  );
  const fixedTotal = roundMoney(fixed + subscriptions);
  const versements = roundMoney(tradeRepublic + crypto);
  const extraIncome = recurringIncomeFor(state, month);
  return {
    month,
    salary,
    extraIncome,
    income: roundMoney((salary ?? 0) + extraIncome),
    fixed,
    subscriptions,
    fixedTotal,
    variable,
    spending: roundMoney(fixedTotal + variable),
    tradeRepublic,
    crypto,
    versements,
    contributions,
    saved: roundMoney(versements + contributions),
  };
}

/** Date de la prochaine paye, au format AAAA-MM-JJ. */
export function nextPayDate(today: string, payDay: number): string {
  const d = Number(today.slice(8, 10));
  const month = today.slice(0, 7);
  const thisMonthDay = Math.min(payDay, daysInMonth(month));
  if (d < thisMonthDay) return `${month}-${String(thisMonthDay).padStart(2, "0")}`;
  const next = shiftMonth(month, 1);
  const nextDay = Math.min(payDay, daysInMonth(next));
  return `${next}-${String(nextDay).padStart(2, "0")}`;
}

export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
}

export interface ResteAVivre {
  month: string;
  salaryMissing: boolean;
  income: number;
  fixedTotal: number;
  fixedPending: number;
  plannedTradeRepublic: number;
  plannedCrypto: number;
  plannedProjects: number;
  plannedSavings: number;
  variable: number;
  reste: number;
  nextPay: string;
  daysToPay: number;
  perDay: number | null;
}

export function resteAVivre(state: AppState, today: string): ResteAVivre {
  const month = monthOf(today);
  const totals = monthTotals(state, month);
  const day = Number(today.slice(8, 10));
  const fixedPending = sum(
    alive(state.fixedExpenses)
      .filter((item) => fixedApplies(item, month) && (item.debitDay == null || item.debitDay > day))
      .map((item) => item.amount),
  );
  const planned = state.settings.planned;
  // Ce qui est prévu reste réservé tant que le versement réel ne l'a pas dépassé.
  const plannedTradeRepublic = roundMoney(Math.max(planned.tradeRepublic, totals.tradeRepublic));
  const plannedCrypto = roundMoney(Math.max(planned.crypto, totals.crypto));
  const plannedProjects = roundMoney(Math.max(planned.projects, totals.contributions));
  const plannedSavings = roundMoney(plannedTradeRepublic + plannedCrypto + plannedProjects);
  const reste = roundMoney(totals.income - totals.fixedTotal - plannedSavings - totals.variable);
  const nextPay = nextPayDate(today, state.settings.payDay);
  const daysToPay = Math.max(0, daysBetween(today, nextPay));
  return {
    month,
    salaryMissing: totals.salary == null,
    income: totals.income,
    fixedTotal: totals.fixedTotal,
    fixedPending,
    plannedTradeRepublic,
    plannedCrypto,
    plannedProjects,
    plannedSavings,
    variable: totals.variable,
    reste,
    nextPay,
    daysToPay,
    perDay: daysToPay > 0 ? roundMoney(reste / daysToPay) : null,
  };
}

export interface CategorySpend {
  category: string;
  icon: string;
  bucket: Bucket;
  cap: number | null;
  fixed: number;
  variable: number;
  total: number;
}

export function categorySpend(state: AppState, month: string): CategorySpend[] {
  const map = new Map<string, CategorySpend>();
  const touch = (name: string) => {
    const key = (name || "Autre").toLowerCase();
    const existing = map.get(key);
    if (existing) return existing;
    const category = categoryFor(state, name);
    const row: CategorySpend = {
      category: category?.name ?? (name || "Autre"),
      icon: category?.icon ?? "autre",
      bucket: category?.bucket ?? "envies",
      cap: category?.cap ?? null,
      fixed: 0,
      variable: 0,
      total: 0,
    };
    map.set(key, row);
    return row;
  };
  for (const item of alive(state.fixedExpenses).filter((entry) => fixedApplies(entry, month))) {
    const row = touch(item.category);
    row.fixed = roundMoney(row.fixed + item.amount);
    row.total = roundMoney(row.fixed + row.variable);
  }
  for (const item of alive(state.expenses).filter((entry) => monthOf(entry.date) === month)) {
    const row = touch(item.category);
    row.variable = roundMoney(row.variable + item.amount);
    row.total = roundMoney(row.fixed + row.variable);
  }
  return [...map.values()].filter((row) => row.total > 0).sort((a, b) => b.total - a.total);
}

export interface BucketLine {
  bucket: Bucket;
  actual: number;
  target: number;
  share: number | null;
  targetShare: number;
}

export function bucketSplit(state: AppState, month: string): BucketLine[] {
  const totals = monthTotals(state, month);
  const actual: Record<Bucket, number> = { besoins: 0, envies: 0, epargne: totals.saved };
  for (const row of categorySpend(state, month)) actual[row.bucket] = roundMoney(actual[row.bucket] + row.total);
  return (Object.keys(BUCKET_TARGETS) as Bucket[]).map((bucket) => ({
    bucket,
    actual: roundMoney(actual[bucket]),
    target: roundMoney(totals.income * BUCKET_TARGETS[bucket]),
    share: totals.income > 0 ? actual[bucket] / totals.income : null,
    targetShare: BUCKET_TARGETS[bucket],
  }));
}

/** Nombre de versements mensuels encore possibles avant l'échéance, mois en cours compris. */
export function monthsUntil(today: string, deadline: string): number {
  const [ty, tm, td] = today.split("-").map(Number);
  const [dy, dm, dd] = deadline.split("-").map(Number);
  if (deadline < today) return 0;
  return Math.max(1, (dy - ty) * 12 + (dm - tm) + (dd >= td ? 1 : 0));
}

export function emergencySuggestion(state: AppState, month: string): number {
  return roundMoney(monthTotals(state, month).fixedTotal * 3);
}

export interface ProjectProgress {
  project: Project;
  saved: number;
  target: number | null;
  suggested: boolean;
  ratio: number;
  remaining: number | null;
  monthsLeft: number | null;
  monthlyNeed: number | null;
  overdue: boolean;
}

export function projectProgress(state: AppState, project: Project, today: string): ProjectProgress {
  const saved = sum(alive(state.contributions).filter((item) => item.projectId === project.id).map((item) => item.amount));
  let target = project.target;
  let suggested = false;
  if (target == null && project.kind === "urgence") {
    const suggestion = emergencySuggestion(state, monthOf(today));
    if (suggestion > 0) {
      target = suggestion;
      suggested = true;
    }
  }
  const remaining = target != null ? roundMoney(Math.max(0, target - saved)) : null;
  const monthsLeft = project.deadline ? monthsUntil(today, project.deadline) : null;
  let monthlyNeed: number | null = null;
  if (remaining != null && monthsLeft != null) {
    monthlyNeed = remaining === 0 ? 0 : roundMoney(remaining / Math.max(1, monthsLeft));
  }
  return {
    project,
    saved,
    target,
    suggested,
    ratio: target && target > 0 ? Math.min(1, saved / target) : 0,
    remaining,
    monthsLeft,
    monthlyNeed,
    overdue: monthsLeft === 0 && (remaining ?? 0) > 0,
  };
}

export function allProjects(state: AppState, today: string): ProjectProgress[] {
  return alive(state.projects)
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "fr"))
    .map((project) => projectProgress(state, project, today));
}

export function totalSetAside(state: AppState): number {
  const ids = new Set(alive(state.projects).map((item) => item.id));
  return sum(alive(state.contributions).filter((item) => ids.has(item.projectId)).map((item) => item.amount));
}

export interface SeriesPoint {
  month: string;
  income: number;
  spending: number;
  saved: number;
}

export function yearSeries(state: AppState, today: string, length = 12): SeriesPoint[] {
  const current = monthOf(today);
  return Array.from({ length }, (_, index) => shiftMonth(current, index - (length - 1))).map((month) => {
    const totals = monthTotals(state, month);
    return { month, income: totals.income, spending: totals.spending, saved: totals.saved };
  });
}

export interface VersementSummary {
  month: Record<VersementAccount, number>;
  total: Record<VersementAccount, number>;
  grandTotal: number;
  series: { month: string; tradeRepublic: number; crypto: number }[];
}

export function versementSummary(state: AppState, month: string, length = 12): VersementSummary {
  const list = alive(state.versements);
  const byAccount = (account: VersementAccount, filter?: string) =>
    sum(list.filter((item) => item.account === account && (!filter || monthOf(item.date) === filter)).map((item) => item.amount));
  const series = Array.from({ length }, (_, index) => shiftMonth(month, index - (length - 1))).map((key) => ({
    month: key,
    tradeRepublic: byAccount("trade-republic", key),
    crypto: byAccount("crypto", key),
  }));
  const total = { "trade-republic": byAccount("trade-republic"), crypto: byAccount("crypto") };
  return {
    month: { "trade-republic": byAccount("trade-republic", month), crypto: byAccount("crypto", month) },
    total,
    grandTotal: roundMoney(total["trade-republic"] + total.crypto),
    series,
  };
}

export interface VintedSummary {
  revenue: number;
  costs: number;
  fees: number;
  profit: number;
  count: number;
  totalRevenue: number;
  totalProfit: number;
  totalCount: number;
}

export function saleProfit(sale: { price: number; cost: number | null; fees: number | null }): number {
  return roundMoney(sale.price - (sale.cost ?? 0) - (sale.fees ?? 0));
}

export function vintedSummary(state: AppState, month: string): VintedSummary {
  const all = alive(state.vintedSales);
  const inMonth = all.filter((item) => monthOf(item.date) === month);
  return {
    revenue: sum(inMonth.map((item) => item.price)),
    costs: sum(inMonth.map((item) => item.cost ?? 0)),
    fees: sum(inMonth.map((item) => item.fees ?? 0)),
    profit: sum(inMonth.map(saleProfit)),
    count: inMonth.length,
    totalRevenue: sum(all.map((item) => item.price)),
    totalProfit: sum(all.map(saleProfit)),
    totalCount: all.length,
  };
}

export interface RecurringSpend {
  label: string;
  count: number;
  total: number;
}

function normalizeNote(note: string): string {
  return note.trim().toLowerCase().replace(/\s+/g, " ");
}

export function findRecurring(expenses: Expense[]): RecurringSpend[] {
  const active = alive(expenses);
  const results: RecurringSpend[] = [];
  const byNote = new Map<string, Expense[]>();
  for (const expense of active) {
    const note = normalizeNote(expense.note);
    if (note.length < 3) continue;
    byNote.set(note, [...(byNote.get(note) ?? []), expense]);
  }
  for (const [label, items] of byNote) {
    if (items.length >= 3 && items.every((item) => item.amount <= 15)) {
      results.push({ label, count: items.length, total: sum(items.map((item) => item.amount)) });
    }
  }
  const byCategory = new Map<string, Expense[]>();
  for (const expense of active) {
    if (expense.amount > 12) continue;
    byCategory.set(expense.category, [...(byCategory.get(expense.category) ?? []), expense]);
  }
  for (const [category, items] of byCategory) {
    if (items.length < 4) continue;
    results.push({ label: `Petits montants en ${category}`, count: items.length, total: sum(items.map((item) => item.amount)) });
  }
  return results.sort((a, b) => b.total - a.total).slice(0, 5);
}

export interface Tip {
  title: string;
  detail: string;
}

export interface MonthReport {
  month: string;
  totals: MonthTotals;
  remaining: number;
  useless: Expense[];
  uselessTotal: number;
  overCap: { category: string; spent: number; cap: number }[];
  recurring: RecurringSpend[];
  savingsRate: number | null;
  yearlySubscriptions: number;
  tips: Tip[];
}

export function buildReport(state: AppState, month: string): MonthReport {
  const totals = monthTotals(state, month);
  const variable = alive(state.expenses).filter((item) => monthOf(item.date) === month);
  const useless = variable.filter((item) => item.useful === "inutile").sort((a, b) => b.amount - a.amount);
  const uselessTotal = sum(useless.map((item) => item.amount));
  const spend = categorySpend(state, month);
  const overCap = spend
    .filter((row) => row.cap != null && row.cap > 0 && row.variable > row.cap + 0.001)
    .map((row) => ({ category: row.category, spent: row.variable, cap: row.cap as number }));
  const recurring = findRecurring(variable);
  const savingsRate = totals.income > 0 ? totals.saved / totals.income : null;
  const remaining = roundMoney(totals.income - totals.spending - totals.saved);
  const yearlySubscriptions = roundMoney(totals.subscriptions * 12);
  const tips: Tip[] = [];

  if (totals.salary == null) {
    tips.push({ title: "Paye manquante", detail: "Saisis ta paye du mois : sans elle, le reste à vivre et le taux d'épargne sont incomplets." });
  }
  if (uselessTotal > 0) {
    const examples = useless.slice(0, 3).map((item) => item.note.trim() || item.category).join(", ");
    tips.push({
      title: "Dépenses évitables",
      detail: `${formatEUR(uselessTotal)} marqués comme évitables${examples ? ` (${examples})` : ""}. Les supprimer le mois prochain, c'est de l'argent en plus pour tes projets.`,
    });
  }
  for (const row of overCap.slice(0, 3)) {
    tips.push({
      title: `${row.category} dépasse son plafond`,
      detail: `${formatEUR(row.spent)} dépensés pour un plafond de ${formatEUR(row.cap)}, soit ${formatEUR(row.spent - row.cap)} de trop. C'est la première catégorie à surveiller.`,
    });
  }
  if (recurring.length > 0) {
    const top = recurring[0];
    tips.push({
      title: "Petits achats répétés",
      detail: `« ${top.label} » revient ${top.count} fois pour ${formatEUR(top.total)}. Un petit achat répété pèse plus qu'il n'en a l'air.`,
    });
  }
  if (yearlySubscriptions > 0) {
    tips.push({
      title: "Abonnements",
      detail: `Tes abonnements coûtent ${formatEUR(yearlySubscriptions)} par an. Vérifie ceux que tu n'utilises plus.`,
    });
  }
  if (savingsRate != null) {
    if (savingsRate >= 0.2) {
      tips.push({ title: "Épargne solide", detail: `${formatPercent(savingsRate)} de ta paye mise de côté ou investie. C'est au-dessus des 20 % visés.` });
    } else {
      const gap = roundMoney(totals.income * 0.2 - totals.saved);
      tips.push({
        title: "Objectif 20 %",
        detail: `Tu as mis de côté ${formatPercent(savingsRate)} de ta paye. Il manque ${formatEUR(gap)} pour atteindre 20 %. Programme le virement le jour de la paye.`,
      });
    }
  }
  if (totals.income > 0 && remaining < 0) {
    const heaviest = spend[0];
    tips.push({
      title: "Mois dans le rouge",
      detail: `Il manque ${formatEUR(Math.abs(remaining))}.${heaviest ? ` La catégorie la plus lourde est ${heaviest.category} (${formatEUR(heaviest.total)}).` : ""}`,
    });
  }
  if (variable.length === 0 && totals.fixedTotal === 0) {
    tips.push({ title: "Rien de noté", detail: "Ajoute tes charges fixes et tes dépenses : le bilan ne voit que ce que tu enregistres." });
  }
  return { month, totals, remaining, useless, uselessTotal, overCap, recurring, savingsRate, yearlySubscriptions, tips: tips.slice(0, 7) };
}

export interface GreenGoal {
  /** Mois où l'on veut être dans le vert (février 2027 au plus tôt). */
  targetMonth: string;
  /** Jour de paye du mois cible. */
  targetPay: string;
  current: number;
  /** Ce qu'on peut encore dépenser d'ici là. */
  spendable: number;
  /** Solde le plus bas possible juste avant la paye cible pour finir dans le vert. */
  limit: number;
}

const FIRST_GREEN_TARGET = "2027-02";

/**
 * Objectif « vert » : solde actuel
 *   + rentrées prévues (paye, rentrées récurrentes) après aujourd'hui jusqu'au jour de paye cible inclus
 *   − charges fixes (dont le remboursement papa) prévues après aujourd'hui, y compris toutes celles du mois cible.
 * Le mois cible est février 2027, puis le mois de la prochaine paye une fois février passé.
 */
export function greenGoal(state: AppState, today: string): GreenGoal | null {
  const live = currentBalance(state, today);
  if (!live) return null;
  const payDay = state.settings.payDay;
  const next = nextPayDate(today, payDay);
  let targetMonth = monthOf(next);
  if (targetMonth < FIRST_GREEN_TARGET) targetMonth = FIRST_GREEN_TARGET;
  const targetPay = clampMonthDay(targetMonth, payDay);
  let total = live.current;
  let targetIncome = 0;
  let targetFixed = 0;
  for (const month of monthsBetween(monthOf(today), targetMonth)) {
    const salary = salaryFor(state, month) ?? 0;
    const payDate = clampMonthDay(month, payDay);
    if (payDate > today && payDate <= targetPay) total += salary;
    if (month === targetMonth) targetIncome += salary;
    for (const income of activeIncomes(state, month)) {
      const arrival = clampMonthDay(month, income.day ?? 1);
      if (arrival > today && arrival <= targetPay) total += income.amount;
      if (month === targetMonth) targetIncome += income.amount;
    }
    if (month <= FIXED_ALREADY_IN_BALANCE_UNTIL) continue;
    for (const item of alive(state.fixedExpenses).filter((entry) => fixedApplies(entry, month))) {
      const debit = clampMonthDay(month, item.debitDay ?? 1);
      if (debit > today && (debit <= targetPay || month === targetMonth)) total -= item.amount;
      if (month === targetMonth) targetFixed += item.amount;
    }
  }
  return {
    targetMonth,
    targetPay,
    current: live.current,
    spendable: roundMoney(total),
    limit: roundMoney(-(targetIncome - targetFixed)),
  };
}

export interface BalanceEvent {
  label: string;
  amount: number;
}

export interface BalancePoint {
  date: string;
  value: number;
  events: BalanceEvent[];
}

export interface BalanceTimeline {
  points: BalancePoint[];
  targetPay: string;
  targetMonth: string;
}

function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Solde jour par jour, du jour du solde relevé jusqu'au jour de paye cible de l'objectif.
 * Passé et aujourd'hui : solde réel estimé. Ensuite : projection avec les rentrées et charges prévues.
 */
export function balanceTimeline(state: AppState, today: string): BalanceTimeline | null {
  const balance = state.balance;
  const goal = greenGoal(state, today);
  if (!balance || !goal) return null;
  const end = goal.targetPay;
  const points: BalancePoint[] = [];
  const enteredExpense = (item: { date: string; updatedAt: string }) => {
    if (item.date > balance.date) return true;
    return item.date === balance.date && item.updatedAt > balance.updatedAt;
  };
  const enteredMove = (item: { date: string; updatedAt: string }) => {
    if (item.date > balance.date) return true;
    if (item.date !== balance.date) return false;
    const fix = state.meta?.balanceMovesFrom2026_12;
    const cutoff = fix && fix > balance.updatedAt ? fix : balance.updatedAt;
    return item.updatedAt > cutoff;
  };
  for (let date = balance.date, guard = 0; date <= end && guard < 400; date = addDaysISO(date, 1), guard += 1) {
    const events: BalanceEvent[] = [];
    let value: number;
    if (date <= today) {
      value = currentBalance(state, date)?.current ?? balance.amount;
      const spent = roundMoney(
        alive(state.expenses).filter((item) => item.date === date && enteredExpense(item)).reduce((a, item) => a + item.amount, 0) +
          alive(state.versements).filter((item) => item.date === date && enteredMove(item)).reduce((a, item) => a + item.amount, 0) +
          alive(state.contributions).filter((item) => item.date === date && enteredMove(item)).reduce((a, item) => a + item.amount, 0),
      );
      if (spent !== 0 && date !== balance.date) events.push({ label: "Dépenses", amount: -spent });
      else if (spent !== 0) events.push({ label: "Dépenses", amount: -spent });
    } else {
      value = currentBalance(state, date)?.current ?? balance.amount;
    }
    if (date > balance.date) {
      const month = monthOf(date);
      if (date === clampMonthDay(month, state.settings.payDay)) {
        const salary = salaryFor(state, month);
        if (salary) events.push({ label: "Paye", amount: salary });
      }
      for (const income of activeIncomes(state, month)) {
        if (date === clampMonthDay(month, income.day ?? 1)) events.push({ label: income.name.replace("Participation de ma femme", "Femme"), amount: income.amount });
      }
      if (month > FIXED_ALREADY_IN_BALANCE_UNTIL) {
        const charges = alive(state.fixedExpenses).filter((item) => fixedApplies(item, month) && date === clampMonthDay(month, item.debitDay ?? 1));
        const papa = charges.filter((item) => item.id.includes("papa"));
        const rest = roundMoney(charges.filter((item) => !item.id.includes("papa")).reduce((a, item) => a + item.amount, 0));
        if (rest > 0) events.push({ label: "Charges", amount: -rest });
        for (const item of papa) events.push({ label: "Papa", amount: -item.amount });
      }
    }
    points.push({ date, value, events });
  }
  return { points, targetPay: end, targetMonth: goal.targetMonth };
}

/** Montant de l'objectif au départ : ce qu'on pouvait dépenser avant les dépenses déjà faites depuis le relevé. */
export function goalSpentSinceBalance(state: AppState, today: string): number {
  const balance = state.balance;
  if (!balance) return 0;
  const live = currentBalance(state, today);
  if (!live) return 0;
  return roundMoney(balance.amount - live.current > 0 ? balance.amount - live.current : 0);
}
