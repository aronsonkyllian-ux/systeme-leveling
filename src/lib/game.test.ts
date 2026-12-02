import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addDays } from "@/lib/dates";
import { createInitialState } from "@/lib/defaults";
import { parseAmount } from "@/lib/format";
import {
  clearQuestDone,
  derive,
  hasPenalty,
  isQuestDoneOn,
  levelFromTotalXp,
  logReading,
  rankForLevel,
  setQuestDone,
  withAchievements,
  xpToAdvance,
} from "@/lib/game";
import { mergeStates, sameState } from "@/lib/merge";
import { addEarning, addExpense, addSaving, buildReport, fixedApplies, monthSnapshot } from "@/lib/money";
import { ID, type AppState, type Expense, type FixedExpense } from "@/lib/types";

const NOW = "2026-12-02T12:00:00.000Z";
const LATER = "2026-12-02T15:00:00.000Z";

function fresh(today = "2026-12-02"): AppState {
  return createInitialState(today, `${today}T08:00:00.000Z`);
}

function completeAllRequired(state: AppState, date: string, now: string): AppState {
  let next = state;
  for (const quest of state.quests) {
    if (quest.deletedAt || quest.kind !== "daily" || !quest.required) continue;
    if (quest.createdOn > date) continue;
    const value = quest.track === "minutes" ? (quest.target ?? 1) : quest.track === "reps" ? quest.target : null;
    next = setQuestDone(next, quest.id, date, value, now);
  }
  return next;
}

describe("niveaux et rangs", () => {
  it("fait monter de niveau avec la courbe prévue", () => {
    assert.equal(xpToAdvance(1), 80);
    assert.deepEqual(levelFromTotalXp(0), { level: 1, into: 0, need: 80 });
    assert.deepEqual(levelFromTotalXp(79), { level: 1, into: 79, need: 80 });
    assert.deepEqual(levelFromTotalXp(80), { level: 2, into: 0, need: 115 });
  });

  it("attribue les rangs E à S", () => {
    assert.equal(rankForLevel(1), "E");
    assert.equal(rankForLevel(5), "E");
    assert.equal(rankForLevel(6), "D");
    assert.equal(rankForLevel(13), "C");
    assert.equal(rankForLevel(21), "B");
    assert.equal(rankForLevel(31), "A");
    assert.equal(rankForLevel(41), "S");
  });
});

describe("quêtes quotidiennes", () => {
  it("ne compte la lecture qu'une fois l'objectif atteint, avec un XP partiel avant", () => {
    const state = logReading(fresh(), 10, "2026-12-02", NOW);
    const reading = state.quests.find((quest) => quest.id === ID.minutes)!;
    assert.equal(isQuestDoneOn(state, reading, "2026-12-02"), false);
    const partial = derive(state, "2026-12-02");
    assert.equal(partial.xp, 10 + 12);
    assert.equal(partial.stats.intelligence, 10 + 1);

    const done = logReading(state, 20, "2026-12-02", LATER);
    assert.equal(isQuestDoneOn(done, reading, "2026-12-02"), true);
    const full = derive(done, "2026-12-02");
    assert.equal(full.xp, 20 + 12);
    assert.equal(full.stats.intelligence, 10 + 2);
  });

  it("construit une série et la zone de pénalité", () => {
    let state = fresh("2026-12-01");
    state = completeAllRequired(state, "2026-12-01", NOW);
    state = completeAllRequired(state, "2026-12-02", LATER);
    assert.equal(derive(state, "2026-12-02").streak, 2);
    assert.equal(hasPenalty(state, "2026-12-02"), false);

    const pompes = state.quests.find((quest) => quest.id === ID.pompes)!;
    state = clearQuestDone(state, pompes.id, "2026-12-01", LATER);
    assert.equal(derive(state, "2026-12-02").streak, 1);
    assert.equal(hasPenalty(state, "2026-12-02"), true);

    const firstDay = fresh("2026-12-02");
    assert.equal(hasPenalty(firstDay, "2026-12-02"), false);
  });

  it("ignore les quêtes créées après la journée", () => {
    const state = fresh("2026-12-01");
    const added = {
      ...state,
      quests: state.quests.map((quest) =>
        quest.id === ID.shaker ? { ...quest, createdOn: "2026-12-03" } : quest,
      ),
    };
    const withoutShaker = completeAllRequired(added, "2026-12-01", NOW);
    assert.equal(derive(withoutShaker, "2026-12-01").streak, 1);
  });
});

describe("fusion", () => {
  it("garde les dépenses des deux appareils et le dernier texte gagne", () => {
    const local = fresh();
    const remote = fresh();
    const expenseA: Expense = {
      id: "a",
      date: "2026-12-02",
      amount: 12,
      category: "Courses",
      note: "pain",
      useful: "utile",
      updatedAt: NOW,
      deletedAt: null,
    };
    const expenseB: Expense = { ...expenseA, id: "b", note: "lait", amount: 3, updatedAt: NOW };
    const edited: Expense = { ...expenseA, note: "pain complet", amount: 4, updatedAt: LATER };
    const merged = mergeStates(
      { ...local, expenses: [expenseA] },
      { ...remote, expenses: [expenseB, edited] },
    );
    assert.deepEqual(
      merged.expenses.map((item) => item.id),
      ["a", "b"],
    );
    assert.equal(merged.expenses.find((item) => item.id === "a")?.note, "pain complet");
  });

  it("respecte une suppression plus récente", () => {
    const base = fresh();
    const expense: Expense = {
      id: "a",
      date: "2026-12-02",
      amount: 8,
      category: "Loisirs",
      note: "jeu",
      useful: "inutile",
      updatedAt: NOW,
      deletedAt: null,
    };
    const tombstone: Expense = { ...expense, deletedAt: LATER, updatedAt: LATER };
    const merged = mergeStates({ ...base, expenses: [tombstone] }, { ...base, expenses: [expense] });
    assert.equal(merged.expenses[0]?.deletedAt, LATER);
  });

  it("reste stable si on fusionne deux fois", () => {
    const local = fresh();
    const remote = fresh();
    const once = mergeStates(local, remote);
    const twice = mergeStates(once, remote);
    assert.equal(sameState(once, twice), true);
  });
});

describe("argent", () => {
  it("calcule le reste du mois avec salaire, Vinted, charges, dépenses et épargne", () => {
    let state = fresh("2026-12-02");
    state = {
      ...state,
      salaries: [{ id: "2026-12", month: "2026-12", amount: 2000, updatedAt: NOW, deletedAt: null }],
      fixedExpenses: [
        {
          id: "loyer",
          name: "Loyer",
          amount: 700,
          category: "Logement",
          fromMonth: "2026-11",
          untilMonth: null,
          updatedAt: NOW,
          deletedAt: null,
        },
        {
          id: "futur",
          name: "Salle",
          amount: 30,
          category: "Sport",
          fromMonth: "2027-01",
          untilMonth: null,
          updatedAt: NOW,
          deletedAt: null,
        },
      ],
    };
    state = addEarning(
      state,
      { id: "v1", source: "vinted", date: "2026-12-02", amount: 40, note: "veste", updatedAt: NOW, deletedAt: null },
      NOW,
    );
    state = addExpense(
      state,
      {
        id: "e1",
        date: "2026-12-02",
        amount: 15,
        category: "Restaurants",
        note: "midi",
        useful: "utile",
        updatedAt: NOW,
        deletedAt: null,
      },
      NOW,
    );
    state = addSaving(state, {
      id: "s1",
      date: "2026-12-02",
      amount: 200,
      note: "virement",
      updatedAt: NOW,
      deletedAt: null,
    });
    const snapshot = monthSnapshot(state, "2026-12", "2026-12-02");
    assert.equal(snapshot.income, 2040);
    assert.equal(snapshot.fixedTotal, 700);
    assert.equal(snapshot.variableTotal, 15);
    assert.equal(snapshot.savingsTotal, 200);
    assert.equal(snapshot.remaining, 2040 - 700 - 15 - 200);
    assert.equal(fixedApplies(state.fixedExpenses[1], "2026-12"), false);
    const ended: FixedExpense = { ...state.fixedExpenses[0], untilMonth: "2026-11" };
    assert.equal(fixedApplies(ended, "2026-12"), false);
  });

  it("signale l'inutile, le plafond dépassé et les petits achats répétés", () => {
    let state = fresh();
    state = {
      ...state,
      salaries: [{ id: "2026-12", month: "2026-12", amount: 1000, updatedAt: NOW, deletedAt: null }],
      categoryBudgets: [
        { id: "food", category: "Alimentation", amount: 10, updatedAt: NOW, deletedAt: null },
      ],
    };
    const coffees: Expense[] = [1, 2, 3, 4].map((index) => ({
      id: `c${index}`,
      date: `2026-12-0${index}`,
      amount: 3,
      category: "Alimentation",
      note: "café",
      useful: index === 1 ? "inutile" : "neutre",
      updatedAt: NOW,
      deletedAt: null,
    }));
    for (const expense of coffees) state = addExpense(state, expense, NOW);
    const report = buildReport(state, "2026-12", "2026-12-04");
    assert.equal(report.snapshot.uselessTotal, 3);
    assert.equal(report.overBudget[0]?.category, "Alimentation");
    assert.ok(report.recurring.some((item) => item.label === "café"));
    assert.ok(report.tips.some((tip) => tip.title === "Dépenses évitables"));
    assert.equal(parseAmount("12,50"), 12.5);
    assert.equal(parseAmount("-1"), null);
  });
});

describe("quêtes principales", () => {
  it("compte un jour de sport et débloque la quête quand l'objectif est atteint", () => {
    let state = fresh("2026-12-01");
    state = completeAllRequired(state, "2026-12-01", NOW);
    const corps = state.quests.find((quest) => quest.id === ID.corps)!;
    state = {
      ...state,
      quests: state.quests.map((quest) => (quest.id === ID.corps ? { ...quest, goalTarget: 1 } : quest)),
    };
    const wrapped = withAchievements(state, "2026-12-02", LATER);
    assert.equal(wrapped.unlocked.length, 1);
    assert.equal(wrapped.unlocked[0]?.id, corps.id);
    const again = withAchievements(wrapped.state, "2026-12-02", LATER);
    assert.equal(again.unlocked.length, 0);
    assert.ok(derive(wrapped.state, "2026-12-02").xp > derive(state, "2026-12-02").xp);
  });

  it("n'ouvre pas de pénalité avant le premier jour", () => {
    const state = fresh("2026-12-02");
    assert.equal(hasPenalty(state, "2026-12-02"), false);
    assert.equal(addDays("2026-12-02", -1), "2026-12-01");
  });
});
