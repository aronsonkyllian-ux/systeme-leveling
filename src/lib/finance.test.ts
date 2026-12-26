import { balanceTimeline, greenGoal, monthTotals } from "@/lib/finance";
import { applyFixedSeed } from "./seed-fixed";
import { applyIncomeBalanceSeed } from "./seed-income-balance";
import { applyWifeJanuaryFix } from "./seed-wife-january";
import { applySalaryPapaSeed } from "./seed-salary-papa";
import { applyBalanceMovesFix } from "./seed-balance-fix";
import { applyWifeIntoFixedSeed } from "./seed-wife-into-fixed";
import { applyPortfolioSeed } from "./seed-portfolio";
import { evaluatePortfolio } from "./quotes";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bucketSplit,
  buildReport,
  monthsUntil,
  nextPayDate,
  projectProgress,
  resteAVivre,
  versementSummary,
} from "@/lib/finance";
import { mergeStates } from "@/lib/merge";
import { createInitialState, normalizeState } from "@/lib/migrate";
import { defaultPersoState } from "@/lib/defaults";
import { ROUTINE_PROTEIN_BAR_ID, ROUTINE_PROTEIN_ID, activeHabits, addHabit, deleteHabit, ringProgress, updateHabit } from "@/lib/perso";
import { addWeight, careStatus, deleteWeight, getDayDoneSet, isBeforeSportStart, parseWeight, setTargetWeight, sortedWeights, toggleCare, toggleDayItem, updateExercises } from "@/lib/perso";
import { PROJECT_IDS, type AppState } from "@/lib/types";

const NOW = "2026-12-16T10:00:00.000Z";
const LATER = "2026-12-16T11:00:00.000Z";
const TODAY = "2026-12-16";

function base(): AppState {
  return createInitialState(TODAY, NOW);
}

function tracked(id: string) {
  return { id, updatedAt: NOW, deletedAt: null };
}

function withMoney(): AppState {
  const state = base();
  return {
    ...state,
    settings: { ...state.settings, payDay: 28, planned: { tradeRepublic: 100, crypto: 50, projects: 150 }, updatedAt: NOW },
    salaries: [{ ...tracked("2026-12"), month: "2026-12", amount: 2000 }],
    fixedExpenses: [
      { ...tracked("f1"), name: "Loyer", amount: 600, category: "Logement", kind: "fixe", debitDay: 5, fromMonth: "2026-01", untilMonth: null },
      { ...tracked("f2"), name: "Assurance", amount: 40, category: "Logement", kind: "fixe", debitDay: 20, fromMonth: "2026-01", untilMonth: null },
      { ...tracked("f3"), name: "Netflix", amount: 15, category: "Abonnements", kind: "abonnement", debitDay: null, fromMonth: "2026-01", untilMonth: null },
      { ...tracked("f4"), name: "Ancien", amount: 99, category: "Autre", kind: "fixe", debitDay: null, fromMonth: "2026-01", untilMonth: "2026-10" },
    ],
    expenses: [
      { ...tracked("e1"), date: "2026-12-02", amount: 80, category: "Alimentation", note: "courses", useful: "utile" },
      { ...tracked("e2"), date: "2026-12-10", amount: 45, category: "Restaurants", note: "resto", useful: "inutile" },
      { ...tracked("e3"), date: "2026-11-10", amount: 999, category: "Shopping", note: "", useful: "neutre" },
    ],
    versements: [{ ...tracked("v1"), date: "2026-12-03", account: "trade-republic", amount: 150, note: "" }],
    contributions: [{ ...tracked("c1"), projectId: PROJECT_IDS.vacances, date: "2026-12-04", amount: 50, note: "" }],
  };
}

describe("reste à vivre", () => {
  it("retire les fixes (même non prélevés), les versements prévus et les dépenses variables", () => {
    const result = resteAVivre(withMoney(), TODAY);
    assert.equal(result.income, 2000);
    assert.equal(result.fixedTotal, 655);
    assert.equal(result.fixedPending, 55);
    // Trade Republic : 150 réels > 100 prévus ; crypto : 50 prévus ; projets : 150 prévus > 50 réels.
    assert.equal(result.plannedSavings, 350);
    assert.equal(result.variable, 125);
    assert.equal(result.reste, 2000 - 655 - 350 - 125);
    assert.equal(result.nextPay, "2026-12-28");
    assert.equal(result.daysToPay, 12);
    assert.equal(result.perDay, Math.round((870 / 12) * 100) / 100);
  });

  it("calcule la prochaine paye, y compris les mois courts", () => {
    assert.equal(nextPayDate("2026-12-16", 1), "2027-01-01");
    assert.equal(nextPayDate("2026-12-28", 28), "2027-01-28");
    assert.equal(nextPayDate("2027-02-10", 31), "2027-02-28");
    assert.equal(nextPayDate("2027-01-31", 31), "2027-02-28");
  });

  it("signale une paye manquante", () => {
    const result = resteAVivre(base(), TODAY);
    assert.equal(result.salaryMissing, true);
    assert.equal(result.reste, 0);
  });
});

describe("50/30/20", () => {
  it("répartit fixes et dépenses selon la catégorie, et compte versements et projets en épargne", () => {
    const split = Object.fromEntries(bucketSplit(withMoney(), "2026-12").map((line) => [line.bucket, line]));
    assert.equal(split.besoins.actual, 600 + 40 + 80);
    assert.equal(split.envies.actual, 15 + 45);
    assert.equal(split.epargne.actual, 200);
    assert.equal(split.besoins.target, 1000);
    assert.equal(split.envies.target, 600);
    assert.equal(split.epargne.target, 400);
    assert.equal(split.epargne.share, 0.1);
  });

  it("suit le changement de groupe d'une catégorie", () => {
    const state = withMoney();
    const next = {
      ...state,
      categories: state.categories.map((item) => (item.name === "Restaurants" ? { ...item, bucket: "besoins" as const } : item)),
    };
    const split = Object.fromEntries(bucketSplit(next, "2026-12").map((line) => [line.bucket, line]));
    assert.equal(split.besoins.actual, 765);
    assert.equal(split.envies.actual, 15);
  });
});

describe("projets", () => {
  it("compte les mois restants jusqu'à l'échéance", () => {
    assert.equal(monthsUntil("2026-12-16", "2027-06-30"), 7);
    assert.equal(monthsUntil("2026-12-16", "2027-06-01"), 6);
    assert.equal(monthsUntil("2026-12-16", "2026-12-20"), 1);
    assert.equal(monthsUntil("2026-12-16", "2026-12-01"), 0);
  });

  it("indique combien mettre par mois pour atteindre la cible", () => {
    const state = withMoney();
    const project = { ...state.projects.find((item) => item.id === PROJECT_IDS.vacances)!, target: 1450, deadline: "2027-06-30" };
    const progress = projectProgress(state, project, TODAY);
    assert.equal(progress.saved, 50);
    assert.equal(progress.remaining, 1400);
    assert.equal(progress.monthsLeft, 7);
    assert.equal(progress.monthlyNeed, 200);
    assert.equal(Math.round(progress.ratio * 1000), 34);
    const noDeadline = projectProgress(state, { ...project, deadline: null }, TODAY);
    assert.equal(noDeadline.monthlyNeed, null);
    const noTarget = projectProgress(state, { ...project, target: null }, TODAY);
    assert.equal(noTarget.target, null);
    assert.equal(noTarget.ratio, 0);
  });

  it("propose 3 mois de charges fixes pour le fonds d'urgence tant qu'aucune cible n'est fixée", () => {
    const state = withMoney();
    const urgence = state.projects.find((item) => item.id === PROJECT_IDS.urgence)!;
    const progress = projectProgress(state, urgence, TODAY);
    assert.equal(progress.target, 655 * 3);
    assert.equal(progress.suggested, true);
    const chosen = projectProgress(state, { ...urgence, target: 1000 }, TODAY);
    assert.equal(chosen.target, 1000);
    assert.equal(chosen.suggested, false);
  });

  it("crée les projets par défaut avec des cibles vides", () => {
    const names = base().projects.map((item) => [item.name, item.target]);
    assert.deepEqual(names, [
      ["Vacances de l'année", null],
      ["Super projet vacances", null],
      ["Fonds d'urgence", null],
    ]);
  });
});

describe("bilan et versements", () => {
  it("ne compte jamais versements et projets comme évitables, et donne le coût annuel des abonnements", () => {
    const report = buildReport(withMoney(), "2026-12");
    assert.equal(report.uselessTotal, 45);
    assert.deepEqual(report.useless.map((item) => item.id), ["e2"]);
    assert.equal(report.yearlySubscriptions, 180);
    assert.equal(report.totals.saved, 200);
    assert.equal(report.savingsRate, 0.1);
  });

  it("résume les versements par compte et depuis le début", () => {
    const state = withMoney();
    state.versements.push({ ...tracked("v2"), date: "2026-11-03", account: "crypto", amount: 70, note: "" });
    const summary = versementSummary(state, "2026-12");
    assert.equal(summary.month["trade-republic"], 150);
    assert.equal(summary.month.crypto, 0);
    assert.equal(summary.total.crypto, 70);
    assert.equal(summary.grandTotal, 220);
    assert.equal(summary.series.length, 12);
    assert.equal(summary.series.at(-1)?.tradeRepublic, 150);
  });

  it("ignore silencieusement les anciennes clés vintedSales au chargement sans perdre les finances", () => {
    const baseState = withMoney();
    const withOldVinted = {
      ...baseState,
      vintedSales: [{ ...tracked("s1"), date: "2026-12-05", item: "Veste", price: 40, cost: 15, fees: 2 }],
    };
    const loaded = normalizeState(withOldVinted, TODAY);
    assert.equal("vintedSales" in loaded, false);
    assert.equal(loaded.salaries[0].amount, 2000);
    assert.equal(loaded.perso.exercises.length, 3);
  });
});

describe("migration de l'ancienne application", () => {
  const legacy = {
    version: 1,
    player: { name: "Kyllian", customTitle: null, wakeTime: "07:00", startedOn: "2026-12-01", updatedAt: NOW },
    settings: { sound: true, yearlyBookGoal: 12, updatedAt: NOW },
    quests: [{ id: "sport-pompes", title: "Pompes" }],
    completions: [{ id: "x", questId: "sport-pompes", date: "2026-12-02" }],
    salaries: [{ id: "2026-12", month: "2026-12", amount: 1800, updatedAt: NOW, deletedAt: null }],
    fixedExpenses: [
      { id: "f1", name: "Loyer", amount: 550, category: "Logement", fromMonth: "2026-12", untilMonth: null, updatedAt: NOW, deletedAt: null },
      { id: "f2", name: "Spotify", amount: 11, category: "Abonnements", fromMonth: "2026-12", untilMonth: null, updatedAt: NOW, deletedAt: null },
    ],
    expenses: [
      { id: "e1", date: "2026-12-03", amount: 12.5, category: "Business", note: "cartons", useful: "utile", updatedAt: NOW, deletedAt: null },
    ],
    savings: [
      { id: "s1", date: "2026-12-04", amount: 100, note: "", goalId: "g1", updatedAt: NOW, deletedAt: null },
      { id: "s2", date: "2026-12-05", amount: 30, note: "", updatedAt: NOW, deletedAt: null },
    ],
    savingsGoals: [{ id: "g1", name: "PS5", target: 500, createdOn: "2026-12-04", updatedAt: NOW, deletedAt: null }],
    earnings: [
      { id: "v1", source: "vinted", date: "2026-12-06", amount: 25, note: "Pull", updatedAt: NOW, deletedAt: null },
      { id: "v0", source: "vinted", date: "2026-12-07", amount: 0, note: "", updatedAt: NOW, deletedAt: null },
    ],
    cryptoBuys: [
      { id: "b1", asset: "ETH", date: "2026-12-08", amountEur: 50, quantity: 0.04, fee: 0.5, note: "", updatedAt: NOW, deletedAt: null },
    ],
    categoryBudgets: [{ id: "cb1", category: "Restaurants", amount: 80, updatedAt: NOW, deletedAt: null }],
    books: [],
    podcastLog: [],
    achievements: [],
  };

  it("reprend toutes les données d'argent et abandonne le jeu", () => {
    const state = normalizeState(legacy, TODAY);
    assert.equal(state.version, 2);
    assert.equal("quests" in state, false);
    assert.equal(state.profile.startedOn, "2026-12-01");
    assert.equal(state.salaries[0].amount, 1800);
    assert.deepEqual(state.fixedExpenses.map((item) => [item.name, item.kind]), [["Loyer", "fixe"], ["Spotify", "abonnement"]]);
    assert.equal(state.expenses[0].amount, 12.5);
    assert.ok(state.categories.some((item) => item.name === "Business"));
    assert.equal(state.categories.find((item) => item.name === "Restaurants")?.cap, 80);
    const ps5 = state.projects.find((item) => item.id === "g1");
    assert.equal(ps5?.name, "PS5");
    assert.equal(ps5?.target, 500);
    assert.equal(state.contributions.find((item) => item.id === "s1")?.projectId, "g1");
    assert.equal(state.contributions.find((item) => item.id === "s2")?.projectId, PROJECT_IDS.epargne);
    assert.ok(state.projects.some((item) => item.id === PROJECT_IDS.epargne));
    assert.ok(state.projects.some((item) => item.id === PROJECT_IDS.vacances));
    assert.deepEqual(state.versements.map((item) => [item.account, item.amount]), [["crypto", 50]]);
  });

  it("est stable et fusionne entre deux appareils sans doublon", () => {
    const first = normalizeState(legacy, TODAY);
    const again = normalizeState(JSON.parse(JSON.stringify(first)), TODAY);
    assert.deepEqual(again, first);
    const otherDevice = normalizeState(legacy, TODAY);
    const edited = {
      ...otherDevice,
      projects: otherDevice.projects.map((item) =>
        item.id === PROJECT_IDS.vacances ? { ...item, target: 1200, updatedAt: LATER } : item,
      ),
    };
    const merged = mergeStates(first, edited);
    assert.equal(merged.projects.length, first.projects.length);
    assert.equal(merged.projects.find((item) => item.id === PROJECT_IDS.vacances)?.target, 1200);
    assert.equal(mergeStates(base(), base()).projects.length, 3);
  });

  it("démarre un état vide propre", () => {
    const state = normalizeState(null, TODAY);
    assert.equal(state.version, 2);
    assert.equal(state.categories.length > 5, true);
    assert.equal(state.projects.length, 3);
  });
});

describe("onglet Perso (routine, entretien, poids)", () => {
  it("gère la routine du jour, le badge janvier et la modification des exercices", () => {
    const state = createInitialState(TODAY, NOW);
    assert.equal(isBeforeSportStart("2026-12-20"), true);
    assert.equal(isBeforeSportStart("2027-01-01"), false);
    let perso = toggleDayItem(state.perso, "2026-12-20", "stretching", NOW);
    assert.equal(getDayDoneSet(perso, "2026-12-20").has("stretching"), true);
    perso = toggleDayItem(perso, "2026-12-20", "stretching", LATER);
    assert.equal(getDayDoneSet(perso, "2026-12-20").has("stretching"), false);
    perso = updateExercises(perso, [{ id: "exo-1", name: "Tractions pronation", detail: "4 × 8" }], LATER);
    assert.equal(perso.exercises[0].name, "Tractions pronation");
    assert.equal(perso.exercises[0].detail, "4 × 8");
  });

  it("garde le rasage fait 7 jours glissants, même après un dimanche", () => {
    let perso = createInitialState(TODAY, NOW).perso;
    // 2026-12-20 est un dimanche.
    perso = toggleCare(perso, "shave", "2026-12-20", NOW);
    assert.equal(careStatus(perso, "shave", "2026-12-20").doneNow, true);
    // Le lundi suivant, il reste fait (l'ancienne semaine calendaire le remettait « À faire »).
    assert.equal(careStatus(perso, "shave", "2026-12-21").doneNow, true);
    assert.equal(careStatus(perso, "shave", "2026-12-26").doneNow, true);
    // 6 jours après : encore fait. 7 jours après : à faire.
    assert.equal(careStatus(perso, "shave", "2026-12-26").lastDate, "2026-12-20");
    assert.equal(careStatus(perso, "shave", "2026-12-27").doneNow, false);
    assert.equal(careStatus(perso, "shave", "2026-12-27").lastDate, "2026-12-20");

    // Annulation un autre jour de la fenêtre glissante : retire le rasage du dimanche.
    perso = toggleCare(perso, "shave", "2026-12-22", LATER);
    assert.equal(careStatus(perso, "shave", "2026-12-22").doneNow, false);
    assert.equal(careStatus(perso, "shave", "2026-12-21").doneNow, false);
    assert.equal(careStatus(perso, "shave", "2026-12-22").lastDate, null);

    // Nouveau rasage après la fenêtre : repart pour 7 jours, y compris au changement de mois.
    perso = toggleCare(perso, "shave", "2026-12-28", LATER);
    assert.equal(careStatus(perso, "shave", "2027-01-03").doneNow, true);
    assert.equal(careStatus(perso, "shave", "2027-01-04").doneNow, false);
  });

  it("suit le rasage par semaine et la voiture par mois avec annulation", () => {
    let perso = createInitialState(TODAY, NOW).perso;
    perso = toggleCare(perso, "shave", "2026-12-10", NOW);
    assert.equal(careStatus(perso, "shave", "2026-12-10").doneNow, true);
    assert.equal(careStatus(perso, "shave", "2026-12-20").doneNow, false);
    assert.equal(careStatus(perso, "shave", "2026-12-20").lastDate, "2026-12-10");
    perso = toggleCare(perso, "shave", "2026-12-20", LATER);
    assert.equal(careStatus(perso, "shave", "2026-12-20").doneNow, true);
    perso = toggleCare(perso, "shave", "2026-12-20", "2026-12-20T12:00:00.000Z");
    assert.equal(careStatus(perso, "shave", "2026-12-20").doneNow, false);
    assert.equal(careStatus(perso, "shave", "2026-12-20").lastDate, "2026-12-10");

    perso = toggleCare(perso, "car-interior", "2026-12-20", LATER);
    assert.equal(careStatus(perso, "car-interior", "2026-12-28").doneNow, true);
    assert.equal(careStatus(perso, "car-interior", "2027-01-02").doneNow, false);
  });

  it("enregistre, trie, supprime les pesées et fusionne entre appareils", () => {
    assert.equal(parseWeight("68,5"), 68.5);
    assert.equal(parseWeight("10"), null);
    const a = createInitialState(TODAY, NOW);
    const b = createInitialState(TODAY, NOW);
    a.perso = addWeight(a.perso, "2026-12-20", 69.2, NOW);
    a.perso = addWeight(a.perso, "2026-12-13", 68.5, NOW);
    b.perso = setTargetWeight(b.perso, 75, LATER);
    const merged = mergeStates(a, b);
    const list = sortedWeights(merged.perso);
    assert.deepEqual(list.map((w) => w.kg), [68.5, 69.2]);
    assert.equal(merged.perso.targetWeight, 75);
    const afterDel = deleteWeight(merged.perso, list[0].id, LATER);
    assert.equal(sortedWeights(afterDel).length, 1);
  });
});

describe("v15 participation femme dans les charges fixes", () => {
  it("passe les charges fixes nettes à 1 499 € dès janvier tout en gardant l'objectif à 1 019 €", () => {
    let state = createInitialState("2026-12-20", NOW);
    state = applyFixedSeed(state, "2026-12-20", NOW);
    state = applyIncomeBalanceSeed(state, NOW);
    state = applyWifeJanuaryFix(state, NOW);
    state = applySalaryPapaSeed(state, NOW);
    state = applyBalanceMovesFix(state, NOW);
    state = applyWifeIntoFixedSeed(state, LATER);

    // Décembre 2026 : charges fixes brutes = 2 199 €, pas de participation encore.
    const dec = monthTotals(state, "2026-12");
    assert.equal(dec.fixedTotal, 2199);
    assert.equal(dec.extraIncome, 0);

    // Janvier 2027 : 2 199 - 700 + 1 000 (papa) = 2 499 €, rentrée unique 3 400 €.
    const jan = monthTotals(state, "2027-01");
    assert.equal(jan.fixedTotal, 2499);
    assert.equal(jan.income, 3400);
    assert.equal(jan.extraIncome, 0);

    // Février 2027 : 2 199 - 700 = 1 499 €, rentrée unique 3 400 €.
    const feb = monthTotals(state, "2027-02");
    assert.equal(feb.fixedTotal, 1499);
    assert.equal(feb.income, 3400);
    assert.equal(feb.extraIncome, 0);

    // Objectif février strictement égal à 1 019 € avec solde -1 783 €.
    const goal = greenGoal(state, "2026-12-20");
    assert.ok(goal);
    assert.equal(goal.current, -1783);
    assert.equal(goal.spendable, 1019);

    // Prochaines échéances : plus de ligne Femme séparée, Charges nettes à -1 499 €.
    const tl = balanceTimeline(state, "2026-12-20");
    assert.ok(tl);
    const events = tl.points.flatMap((p) => p.events.filter((e) => e.label !== "Dépenses"));
    assert.equal(events.some((e) => e.label === "Femme"), false);
    assert.deepEqual(
      events.map((e) => [e.label, e.amount]),
      [
        ["Charges nettes", -1499],
        ["Paye", 3400],
        ["Papa", -1000],
        ["Charges nettes", -1499],
        ["Paye", 3400],
      ],
    );
  });
});

describe("v15 portefeuille et valorisation", () => {
  it("importe les 5 actions Trade Republic + ETH OKX (sans Intel ni CW8) et calcule la perf", () => {
    let state = createInitialState("2026-12-20", NOW);
    state = applyPortfolioSeed(state, NOW);
    const holdings = state.holdings ?? [];
    assert.equal(holdings.length, 6);
    const tickers = holdings.map((h) => h.ticker).sort();
    assert.deepEqual(tickers, ["ASC", "DFIN", "ETH", "LPG", "NUE", "PSX"]);

    const summary = evaluatePortfolio(holdings, {
      ASC: { ticker: "ASC", priceEur: 18, priceNative: 19.2, currency: "USD", dayChangePct: 1, source: "yahoo" },
      ETH: { ticker: "ETH", priceEur: 1450, priceNative: 1450, currency: "EUR", dayChangePct: null, source: "coinbase" },
    });
    assert.equal(summary.stocks.length, 5);
    assert.equal(summary.cryptos.length, 1);
    assert.ok(summary.investedEur > 170 && summary.investedEur < 176);
    assert.ok(summary.currentValueEur > summary.investedEur);
    assert.ok(summary.pnlPct != null && summary.pnlPct > 0);
  });
});

describe("v16 santé du jour", () => {
  it("initialise les 5 habitudes et garde l'existant", () => {
    const base = createInitialState("2026-12-20", NOW);
    let perso = toggleDayItem(base.perso, "2026-12-20", "stretching", NOW);
    perso = updateExercises(perso, [{ id: "exo-1", name: "Dips", detail: "3x8" }], NOW);
    perso = addWeight(perso, "2026-12-20", 60, NOW);
    const legacyPerso: Record<string, unknown> = { ...perso };
    delete legacyPerso.healthHabits;
    const loaded = normalizeState(JSON.parse(JSON.stringify({ ...base, perso: legacyPerso })), "2026-12-20");
    assert.equal(activeHabits(loaded.perso).length, 5);
    assert.equal(loaded.perso.exercises[0].name, "Dips");
    assert.equal(sortedWeights(loaded.perso).length, 1);
    assert.equal(ringProgress(loaded.perso, "2026-12-20").done, 1);
  });
  it("ajoute, modifie et supprime une habitude", () => {
    let p = defaultPersoState();
    p = addHabit(p, "Pas de soda", "", NOW);
    assert.equal(activeHabits(p).length, 6);
    const id = activeHabits(p)[5].id;
    p = updateHabit(p, id, "Zéro soda", "x", LATER);
    assert.equal(activeHabits(p)[5].name, "Zéro soda");
    p = deleteHabit(p, id, LATER);
    assert.equal(activeHabits(p).length, 5);
  });
  it("anneau avant / après le 1er janvier", () => {
    let p = defaultPersoState();
    p = toggleDayItem(p, "2026-12-20", "exo-1", NOW);
    p = toggleDayItem(p, "2026-12-20", "health-water", NOW);
    assert.deepEqual(ringProgress(p, "2026-12-20"), { done: 1, total: 5, includesSport: false });
    p = toggleDayItem(p, "2027-01-01", "exo-1", NOW);
    assert.deepEqual(ringProgress(p, "2027-01-01"), { done: 1, total: 10, includesSport: true });
  });
  it("barre protéinée : quotidienne, comptée dans l'anneau dès janvier seulement", () => {
    assert.notEqual(ROUTINE_PROTEIN_BAR_ID, ROUTINE_PROTEIN_ID);
    let p = defaultPersoState();
    p = toggleDayItem(p, "2026-12-26", ROUTINE_PROTEIN_BAR_ID, NOW);
    assert.equal(getDayDoneSet(p, "2026-12-26").has(ROUTINE_PROTEIN_BAR_ID), true);
    assert.equal(getDayDoneSet(p, "2026-12-27").has(ROUTINE_PROTEIN_BAR_ID), false);
    assert.deepEqual(ringProgress(p, "2026-12-26"), { done: 0, total: 5, includesSport: false });
    p = toggleDayItem(p, "2027-01-02", ROUTINE_PROTEIN_BAR_ID, NOW);
    p = toggleDayItem(p, "2027-01-02", ROUTINE_PROTEIN_ID, NOW);
    assert.deepEqual(ringProgress(p, "2027-01-02"), { done: 2, total: 10, includesSport: true });
    const loaded = normalizeState(JSON.parse(JSON.stringify({ ...createInitialState("2027-01-02", NOW), perso: p })), "2027-01-02");
    assert.equal(getDayDoneSet(loaded.perso, "2027-01-02").has(ROUTINE_PROTEIN_BAR_ID), true);
  });
});
