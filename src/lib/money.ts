import { daysInMonth, monthOf } from "@/lib/dates";
import { formatEUR, formatPercent, roundMoney } from "@/lib/format";
import { ID } from "@/lib/types";
import { setQuestDone } from "@/lib/game";
import type { AppState, CryptoBuy, Earning, Expense, FixedExpense, Saving, SavingsGoal } from "@/lib/types";

export interface CategorySpend {
  category: string;
  fixed: number;
  variable: number;
  total: number;
}

export interface MonthSnapshot {
  month: string;
  salary: number | null;
  salaryMissing: boolean;
  income: number;
  fixedTotal: number;
  variableTotal: number;
  savingsTotal: number;
  cryptoTotal: number;
  remaining: number;
  byCategory: CategorySpend[];
  useless: Expense[];
  uselessTotal: number;
  daysLeft: number | null;
  perDay: number | null;
}

export interface RecurringSpend {
  label: string;
  count: number;
  total: number;
}

export interface Tip {
  title: string;
  detail: string;
}

export interface MonthReport {
  month: string;
  snapshot: MonthSnapshot;
  overBudget: { category: string; spent: number; budget: number }[];
  recurring: RecurringSpend[];
  savingsRate: number | null;
  tips: Tip[];
}

function alive<T extends { deletedAt: string | null }>(items: T[]): T[] {
  return items.filter((item) => !item.deletedAt);
}

export function fixedApplies(expense: FixedExpense, month: string): boolean {
  if (expense.deletedAt) return false;
  if (expense.fromMonth > month) return false;
  if (expense.untilMonth && expense.untilMonth < month) return false;
  return true;
}

export function monthSnapshot(state: AppState, month: string, today: string): MonthSnapshot {
  const salaryRow = state.salaries.find((item) => item.id === month && !item.deletedAt);
  const salary = salaryRow ? salaryRow.amount : null;
  // Les ventes Vinted ne comptent pas ici : c'est un business à part.
  const income = roundMoney(salary ?? 0);
  const fixed = alive(state.fixedExpenses).filter((item) => fixedApplies(item, month));
  const variable = alive(state.expenses).filter((item) => monthOf(item.date) === month);
  const savings = alive(state.savings).filter((item) => monthOf(item.date) === month);
  const crypto = alive(state.cryptoBuys ?? []).filter((item) => monthOf(item.date) === month);
  const cryptoTotal = roundMoney(crypto.reduce((sum, item) => sum + item.amountEur, 0));
  const fixedTotal = roundMoney(fixed.reduce((sum, item) => sum + item.amount, 0));
  const variableTotal = roundMoney(variable.reduce((sum, item) => sum + item.amount, 0));
  const savingsTotal = roundMoney(savings.reduce((sum, item) => sum + item.amount, 0));
  const remaining = roundMoney(income - fixedTotal - variableTotal - savingsTotal - cryptoTotal);
  const categories = new Map<string, CategorySpend>();
  const touch = (category: string) => {
    const current = categories.get(category) ?? { category, fixed: 0, variable: 0, total: 0 };
    categories.set(category, current);
    return current;
  };
  for (const item of fixed) {
    const row = touch(item.category || "Autre");
    row.fixed = roundMoney(row.fixed + item.amount);
    row.total = roundMoney(row.fixed + row.variable);
  }
  for (const item of variable) {
    const row = touch(item.category || "Autre");
    row.variable = roundMoney(row.variable + item.amount);
    row.total = roundMoney(row.fixed + row.variable);
  }
  const byCategory = [...categories.values()].sort((a, b) => b.total - a.total);
  const useless = variable.filter((item) => item.useful === "inutile").sort((a, b) => b.amount - a.amount);
  const uselessTotal = roundMoney(useless.reduce((sum, item) => sum + item.amount, 0));
  const isCurrent = monthOf(today) === month;
  let daysLeft: number | null = null;
  let perDay: number | null = null;
  if (isCurrent) {
    const dim = daysInMonth(month);
    const dayNum = Number(today.slice(8, 10));
    daysLeft = Math.max(1, dim - dayNum + 1);
    perDay = roundMoney(remaining / daysLeft);
  }
  return {
    month,
    salary,
    salaryMissing: salary == null,
    income,
    fixedTotal,
    variableTotal,
    savingsTotal,
    cryptoTotal,
    remaining,
    byCategory,
    useless,
    uselessTotal,
    daysLeft,
    perDay,
  };
}

function normalizeNote(note: string): string {
  return note.trim().toLowerCase().replace(/\s+/g, " ");
}

export function findRecurring(expenses: Expense[]): RecurringSpend[] {
  const active = alive(expenses);
  const byNote = new Map<string, Expense[]>();
  for (const expense of active) {
    const note = normalizeNote(expense.note);
    if (note.length < 3) continue;
    byNote.set(note, [...(byNote.get(note) ?? []), expense]);
  }
  const results: RecurringSpend[] = [];
  for (const [label, items] of byNote) {
    if (items.length >= 3 && items.every((item) => item.amount <= 15)) {
      results.push({
        label,
        count: items.length,
        total: roundMoney(items.reduce((sum, item) => sum + item.amount, 0)),
      });
    }
  }
  const byCategory = new Map<string, Expense[]>();
  for (const expense of active) {
    if (expense.amount > 12) continue;
    byCategory.set(expense.category, [...(byCategory.get(expense.category) ?? []), expense]);
  }
  for (const [category, items] of byCategory) {
    if (items.length < 4) continue;
    const label = `Petits montants en ${category}`;
    if (results.some((item) => item.label.toLowerCase() === category.toLowerCase())) continue;
    results.push({
      label,
      count: items.length,
      total: roundMoney(items.reduce((sum, item) => sum + item.amount, 0)),
    });
  }
  return results.sort((a, b) => b.total - a.total).slice(0, 5);
}

export function buildReport(state: AppState, month: string, today: string): MonthReport {
  const snapshot = monthSnapshot(state, month, today);
  const variable = alive(state.expenses).filter((item) => monthOf(item.date) === month);
  const budgets = alive(state.categoryBudgets);
  const overBudget = budgets
    .map((budget) => {
      const spent = snapshot.byCategory.find((row) => row.category === budget.category)?.total ?? 0;
      return { category: budget.category, spent, budget: budget.amount };
    })
    .filter((row) => row.budget > 0 && row.spent > row.budget + 0.001);
  const recurring = findRecurring(variable);
  const investedTotal = snapshot.savingsTotal + snapshot.cryptoTotal;
  const savingsRate = snapshot.income > 0 ? investedTotal / snapshot.income : null;
  const tips: Tip[] = [];

  if (snapshot.salaryMissing) {
    tips.push({
      title: "Salaire manquant",
      detail: "Saisis le salaire de ce mois. Sans lui, le reste à vivre et le taux d'épargne sont incomplets.",
    });
  }
  if (snapshot.uselessTotal > 0) {
    const examples = snapshot.useless
      .slice(0, 3)
      .map((item) => item.note.trim() || item.category)
      .join(", ");
    tips.push({
      title: "Dépenses évitables",
      detail: `Tu as marqué ${formatEUR(snapshot.uselessTotal)} comme inutiles${examples ? ` (${examples})` : ""}. Les retirer le mois prochain, c'est un gain direct, sans toucher au reste.`,
    });
  }
  for (const row of overBudget.slice(0, 3)) {
    tips.push({
      title: `${row.category} dépasse le plafond`,
      detail: `${formatEUR(row.spent)} dépensés pour un plafond de ${formatEUR(row.budget)}. L'écart est de ${formatEUR(row.spent - row.budget)}. Baisse d'abord cette catégorie.`,
    });
  }
  if (recurring.length > 0) {
    const top = recurring[0];
    tips.push({
      title: "Achats répétés",
      detail: `« ${top.label} » revient ${top.count} fois, pour ${formatEUR(top.total)}. Un petit achat répété pèse plus qu'il n'en a l'air. Fixe-lui un plafond de la semaine.`,
    });
  }
  if (savingsRate == null) {
    tips.push({
      title: "Taux d'épargne invisible",
      detail: "Dès qu'un revenu est saisi, le Système calcule la part réellement mise de côté.",
    });
  } else if (savingsRate >= 0.2) {
    tips.push({
      title: "Épargne solide",
      detail: `${formatPercent(savingsRate)} du revenu est parti en épargne ou en ETH. Garde ce rythme : c'est lui qui fait avancer la quête principale.`,
    });
  } else if (savingsRate >= 0.1) {
    tips.push({
      title: "Prochain palier : 20 %",
      detail: `Tu es à ${formatPercent(savingsRate)}. Sur ${formatEUR(snapshot.income)} de revenus, 20 % feraient ${formatEUR(snapshot.income * 0.2)}. L'écart tient souvent dans les dépenses marquées inutiles.`,
    });
  } else {
    tips.push({
      title: "Mettre de côté, même peu",
      detail: `Taux d'épargne : ${formatPercent(savingsRate)}. Vise d'abord 10 %, puis 20 %. Sur ${formatEUR(snapshot.income)}, 10 % font ${formatEUR(snapshot.income * 0.1)}. Programme le virement le jour du salaire.`,
    });
  }
  if (snapshot.remaining < 0) {
    const heaviest = snapshot.byCategory[0];
    tips.push({
      title: "Mois dans le rouge",
      detail: `Il manque ${formatEUR(Math.abs(snapshot.remaining))}.${heaviest ? ` La catégorie la plus lourde est ${heaviest.category} (${formatEUR(heaviest.total)}).` : ""} Le mois prochain, c'est elle qu'il faut plafonner en premier.`,
    });
  } else if (snapshot.perDay != null && snapshot.daysLeft != null) {
    tips.push({
      title: "Rythme jusqu'à la fin du mois",
      detail: `Il reste ${formatEUR(snapshot.remaining)} pour ${snapshot.daysLeft} jour${snapshot.daysLeft > 1 ? "s" : ""}, soit environ ${formatEUR(snapshot.perDay)} par jour après l'épargne déjà mise de côté.`,
    });
  }
  if (snapshot.cryptoTotal > 0) {
    tips.push({
      title: "ETH acheté ce mois-ci",
      detail: `${formatEUR(snapshot.cryptoTotal)} placés en ETH. C'est de l'investissement, pas une dépense perdue : ils comptent dans ton taux d'épargne et ne sont jamais signalés comme évitables.`,
    });
  }
  if (variable.length === 0 && snapshot.fixedTotal === 0) {
    tips.push({
      title: "Suivi encore vide",
      detail: "Ajoute tes charges fixes et note les dépenses du jour. Le rapport ne peut voir que ce que tu enregistres.",
    });
  }
  return { month, snapshot, overBudget, recurring, savingsRate, tips: tips.slice(0, 7) };
}

export function hasMoneyData(state: AppState, month: string, today: string): boolean {
  const snapshot = monthSnapshot(state, month, today);
  return (
    !snapshot.salaryMissing ||
    snapshot.cryptoTotal > 0 ||
    snapshot.fixedTotal > 0 ||
    snapshot.variableTotal > 0 ||
    snapshot.savingsTotal > 0
  );
}

export function monthsWithHistory(state: AppState, today: string): string[] {
  const keys = new Set<string>([monthOf(today), monthOf(state.player.startedOn)]);
  for (const item of alive(state.expenses)) keys.add(monthOf(item.date));
  for (const item of alive(state.savings)) keys.add(monthOf(item.date));
  for (const item of alive(state.cryptoBuys ?? [])) keys.add(monthOf(item.date));
  for (const item of state.salaries) if (!item.deletedAt) keys.add(item.month);
  for (const item of alive(state.fixedExpenses)) keys.add(item.fromMonth);
  return [...keys].filter((month) => month <= monthOf(today)).sort((a, b) => b.localeCompare(a));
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

export function addExpense(state: AppState, expense: Expense, now: string): AppState {
  const next = { ...state, expenses: upsertById(state.expenses, expense) };
  return setQuestDone(next, ID.depenses, expense.date, null, now);
}

export function addSaving(state: AppState, saving: Saving): AppState {
  return { ...state, savings: upsertById(state.savings, saving) };
}

export function addEarning(state: AppState, earning: Earning, now: string): AppState {
  const next = { ...state, earnings: upsertById(state.earnings, earning) };
  return setQuestDone(next, ID.gains, earning.date, earning.amount, now);
}

export function addCryptoBuy(state: AppState, buy: CryptoBuy): AppState {
  return { ...state, cryptoBuys: upsertById(state.cryptoBuys ?? [], buy) };
}

export function addSavingsGoal(state: AppState, goal: SavingsGoal): AppState {
  return { ...state, savingsGoals: upsertById(state.savingsGoals ?? [], goal) };
}

export interface GoalProgress {
  goal: SavingsGoal;
  saved: number;
  ratio: number;
}

export function goalProgress(state: AppState): GoalProgress[] {
  return alive(state.savingsGoals ?? [])
    .map((goal) => {
      const saved = roundMoney(
        alive(state.savings)
          .filter((item) => item.goalId === goal.id)
          .reduce((sum, item) => sum + item.amount, 0),
      );
      return { goal, saved, ratio: goal.target > 0 ? Math.min(1, saved / goal.target) : 0 };
    })
    .sort((a, b) => a.goal.createdOn.localeCompare(b.goal.createdOn) || a.goal.name.localeCompare(b.goal.name, "fr"));
}

export interface CryptoStats {
  invested: number;
  quantity: number;
  fees: number;
  averagePrice: number | null;
  count: number;
}

export function cryptoStats(buys: CryptoBuy[]): CryptoStats {
  const list = alive(buys);
  const invested = roundMoney(list.reduce((sum, item) => sum + item.amountEur, 0));
  const quantity = list.reduce((sum, item) => sum + item.quantity, 0);
  const fees = roundMoney(list.reduce((sum, item) => sum + (item.fee ?? 0), 0));
  return {
    invested,
    quantity: Math.round(quantity * 1e8) / 1e8,
    fees,
    averagePrice: quantity > 0 ? roundMoney(invested / quantity) : null,
    count: list.length,
  };
}

export interface EarningsStats {
  day: number;
  month: number;
  total: number;
  monthCount: number;
}

export function earningsStats(state: AppState, date: string): EarningsStats {
  const list = alive(state.earnings);
  const month = monthOf(date);
  const inMonth = list.filter((item) => monthOf(item.date) === month);
  return {
    day: roundMoney(list.filter((item) => item.date === date).reduce((sum, item) => sum + item.amount, 0)),
    month: roundMoney(inMonth.reduce((sum, item) => sum + item.amount, 0)),
    total: roundMoney(list.reduce((sum, item) => sum + item.amount, 0)),
    monthCount: inMonth.filter((item) => item.amount > 0).length,
  };
}
