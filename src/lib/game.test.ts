import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addDays } from "@/lib/dates";
import { createInitialState } from "@/lib/defaults";
import { parseAmount } from "@/lib/format";
import {
  clearQuestDone,
  derive,
  migrateSport,
  missedSessionDays,
  normalizeState,
  sportBlocks,
  validateSession,
  isQuestDoneOn,
  levelFromTotalXp,
  rankForLevel,
  setQuestDone,
  withAchievements,
  xpToAdvance,
} from "@/lib/game";
import { mergeStates, sameState } from "@/lib/merge";
import {
  addCryptoBuy,
  addEarning,
  addExpense,
  addSaving,
  buildReport,
  cryptoStats,
  earningsStats,
  fixedApplies,
  goalProgress,
  monthSnapshot,
} from "@/lib/money";
import { currentPodcast, listenPodcast, listenedCount, skipPodcast, undoPodcast } from "@/lib/podcast";
import { EPISODES, SHOWS } from "@/lib/podcasts";
import { athProgress, parseMarket, valuation } from "@/lib/eth-price";
import { ID, SESSION_PENALTY_XP, type AppState, type Expense, type FixedExpense } from "@/lib/types";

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
  it("construit une série et repère la séance manquée", () => {
    let state = fresh("2026-12-01");
    state = completeAllRequired(state, "2026-12-01", NOW);
    state = completeAllRequired(state, "2026-12-02", LATER);
    assert.equal(derive(state, "2026-12-02").streak, 2);

    const pompes = state.quests.find((quest) => quest.id === ID.pompes)!;
    state = clearQuestDone(state, pompes.id, "2026-12-01", LATER);
    assert.equal(derive(state, "2026-12-02").streak, 1);
    assert.deepEqual(missedSessionDays(state, "2026-12-02"), ["2026-12-01"]);

    const firstDay = fresh("2026-12-02");
    assert.deepEqual(missedSessionDays(firstDay, "2026-12-02"), []);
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
  it("calcule le reste du mois sans Vinted, avec charges, dépenses, épargne et ETH", () => {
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
    assert.equal(snapshot.income, 2000);
    assert.equal(snapshot.fixedTotal, 700);
    assert.equal(snapshot.variableTotal, 15);
    assert.equal(snapshot.savingsTotal, 200);
    assert.equal(snapshot.remaining, 2000 - 700 - 15 - 200);
    assert.equal(earningsStats(state, "2026-12-02").month, 40);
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
    assert.deepEqual(missedSessionDays(state, "2026-12-02"), []);
    assert.equal(addDays("2026-12-02", -1), "2026-12-01");
  });
});

describe("séance de sport", () => {
  it("propose quatre blocs avec les objectifs de départ", () => {
    const blocks = sportBlocks(fresh());
    assert.deepEqual(
      blocks.map((quest) => [quest.title, quest.target, quest.unit]),
      [
        ["Pompes", 10, "répétitions"],
        ["Abdos", 15, "répétitions"],
        ["Jambes", 15, "répétitions"],
        ["Étirements", 5, "minutes"],
      ],
    );
  });

  it("une seule validation couvre toute la séance", () => {
    const state = validateSession(fresh("2026-12-01"), "2026-12-01", { [ID.pompes]: 12 }, NOW);
    for (const block of sportBlocks(state)) assert.equal(isQuestDoneOn(state, block, "2026-12-01"), true);
    assert.equal(state.completions.find((item) => item.questId === ID.pompes)?.value, 12);
  });

  it("retire des points sans rien annoncer, une fois par jour manqué", () => {
    const base = fresh("2026-12-01");
    const none = derive(base, "2026-12-04");
    assert.deepEqual(missedSessionDays(base, "2026-12-04"), ["2026-12-01", "2026-12-02", "2026-12-03"]);
    assert.equal(none.penaltyXp, 3 * SESSION_PENALTY_XP);
    assert.equal(none.xp, 0);

    let state = validateSession(base, "2026-12-02", {}, NOW);
    state = { ...state, completions: state.completions.map((item) => ({ ...item })) };
    assert.deepEqual(missedSessionDays(state, "2026-12-04"), ["2026-12-01", "2026-12-03"]);
    const gained = derive(state, "2026-12-04");
    assert.equal(gained.penaltyXp, 2 * SESSION_PENALTY_XP);
    assert.equal(gained.xp, 60 - 2 * SESSION_PENALTY_XP);
    assert.equal(missedSessionDays(state, "2026-12-01").length, 0);
  });

  it("migre les anciennes quêtes sans perdre l'XP déjà gagné ni punir le passé", () => {
    const legacy = fresh("2026-11-20");
    const squats = { ...legacy.quests.find((quest) => quest.id === ID.pompes)!, id: ID.squats, title: "Squats", sort: 20 };
    const old: AppState = {
      ...legacy,
      quests: [
        ...legacy.quests.filter((quest) => ![ID.abdos, ID.jambes, ID.etirements].some((id) => id === quest.id)),
        squats,
      ],
    };
    const done = setQuestDone(old, ID.squats, "2026-11-21", 15, NOW);
    const migrated = normalizeState(JSON.parse(JSON.stringify(done)), "2026-12-05");
    assert.equal(migrated.quests.find((quest) => quest.id === ID.squats)?.deletedAt != null, true);
    assert.equal(sportBlocks(migrated).length, 4);
    assert.equal(migrated.cryptoBuys.length, 0);
    assert.equal(migrated.savingsGoals.length, 0);
    assert.equal(derive(migrated, "2026-12-05").xp, 16);
    assert.equal(derive(migrated, "2026-12-05").penaltyXp, 0);
    assert.deepEqual(missedSessionDays(migrated, "2026-12-07"), ["2026-12-06"]);
    assert.equal(sameState(migrateSport(migrated), migrated), true);
  });
});

describe("vinted, épargne et ETH", () => {
  it("garde les ventes Vinted hors du budget", () => {
    let state = fresh("2026-12-02");
    state = addEarning(
      state,
      { id: "v1", source: "vinted", date: "2026-12-02", amount: 40, note: "veste", updatedAt: NOW, deletedAt: null },
      NOW,
    );
    const snapshot = monthSnapshot(state, "2026-12", "2026-12-02");
    assert.equal(snapshot.income, 0);
    assert.equal(snapshot.remaining, 0);
    const stats = earningsStats(state, "2026-12-02");
    assert.deepEqual([stats.day, stats.month, stats.total, stats.monthCount], [40, 40, 40, 1]);
  });

  it("compte l'ETH comme un investissement, jamais comme une dépense évitable", () => {
    let state = fresh("2026-12-02");
    state = {
      ...state,
      salaries: [{ id: "2026-12", month: "2026-12", amount: 2000, updatedAt: NOW, deletedAt: null }],
    };
    state = addCryptoBuy(state, {
      id: "c1",
      asset: "ETH",
      date: "2026-12-02",
      amountEur: 100,
      quantity: 0.05,
      fee: 1,
      note: "OKX DCA",
      updatedAt: NOW,
      deletedAt: null,
    });
    const snapshot = monthSnapshot(state, "2026-12", "2026-12-02");
    assert.equal(snapshot.cryptoTotal, 100);
    assert.equal(snapshot.remaining, 1900);
    assert.equal(snapshot.variableTotal, 0);
    assert.equal(snapshot.uselessTotal, 0);
    const report = buildReport(state, "2026-12", "2026-12-02");
    assert.equal(report.savingsRate, 0.05);
    assert.equal(report.tips.some((tip) => tip.title === "Dépenses évitables"), false);
    const stats = cryptoStats(state.cryptoBuys);
    assert.deepEqual([stats.invested, stats.quantity, stats.averagePrice, stats.fees], [100, 0.05, 2000, 1]);
  });

  it("valorise l'ETH et lit la réponse CoinGecko", () => {
    const market = parseMarket([{ current_price: 1300, ath: 4000, ath_date: "2025-08-24T10:41:03.000Z" }]);
    assert.equal(market?.price, 1300);
    assert.equal(parseMarket([]), null);
    assert.equal(parseMarket([{ current_price: "x", ath: 4000 }]), null);
    const worth = valuation(0.1, 100, 1300);
    assert.equal(worth.value, 130);
    assert.equal(worth.gain, 30);
    assert.equal(worth.gainPct, 0.3);
    assert.equal(athProgress(1000, 4000), 0.25);
    assert.equal(athProgress(5000, 4000), 1);
  });

  it("fait avancer un objectif d'épargne choisi par le joueur", () => {
    let state = fresh("2026-12-02");
    state = {
      ...state,
      savingsGoals: [{ id: "g1", name: "Voyage", target: 1000, createdOn: "2026-12-02", updatedAt: NOW, deletedAt: null }],
    };
    state = addSaving(state, { id: "s1", date: "2026-12-02", amount: 250, note: "", goalId: "g1", updatedAt: NOW, deletedAt: null });
    state = addSaving(state, { id: "s2", date: "2026-12-02", amount: 50, note: "", updatedAt: NOW, deletedAt: null });
    const [progress] = goalProgress(state);
    assert.equal(progress.saved, 250);
    assert.equal(progress.ratio, 0.25);
    assert.equal(monthSnapshot(state, "2026-12", "2026-12-02").savingsTotal, 300);
  });

  it("fusionne achats ETH et objectifs entre appareils", () => {
    const local = addCryptoBuy(fresh(), { id: "a", asset: "ETH", date: "2026-12-02", amountEur: 10, quantity: 0.01, fee: null, note: "", updatedAt: NOW, deletedAt: null });
    const remote = addCryptoBuy(fresh(), { id: "b", asset: "ETH", date: "2026-12-03", amountEur: 20, quantity: 0.02, fee: null, note: "", updatedAt: NOW, deletedAt: null });
    assert.deepEqual(mergeStates(local, remote).cryptoBuys.map((item) => item.id), ["a", "b"]);
  });
});

describe("podcast", () => {
  const day = "2026-12-06";

  it("propose un épisode, puis le suivant sans jamais répéter", () => {
    let state = fresh(day);
    const seen = new Set<string>();
    for (let i = 0; i < EPISODES.length; i += 1) {
      const current = currentPodcast(state);
      assert.equal(current.kind, "episode");
      if (current.kind !== "episode") return;
      assert.equal(seen.has(current.episode.id), false);
      seen.add(current.episode.id);
      state = listenPodcast(state, current.episode.id, day, NOW);
    }
    assert.equal(listenedCount(state), EPISODES.length);
    assert.equal(currentPodcast(state).kind, "latest");
  });

  it("valide la quête du jour avec XP d'intelligence, et l'annulation la rouvre", () => {
    let state = fresh(day);
    const first = currentPodcast(state);
    assert.equal(first.kind, "episode");
    if (first.kind !== "episode") return;
    const before = derive(state, day);
    state = listenPodcast(state, first.episode.id, day, NOW);
    const quest = state.quests.find((item) => item.id === ID.podcast)!;
    assert.equal(isQuestDoneOn(state, quest, day), true);
    const after = derive(state, day);
    assert.equal(after.xp - before.xp, quest.xp);
    assert.equal(after.stats.intelligence - before.stats.intelligence, 1);
    const next = currentPodcast(state);
    assert.equal(next.kind === "episode" && next.episode.id !== first.episode.id, true);
    state = undoPodcast(state, day, LATER);
    assert.equal(isQuestDoneOn(state, quest, day), false);
    assert.equal(listenedCount(state), 0);
  });

  it("passer un épisode donne zéro XP et propose un autre épisode", () => {
    let state = fresh(day);
    const first = currentPodcast(state);
    if (first.kind !== "episode") return;
    state = skipPodcast(state, first.episode.id, day, NOW);
    const next = currentPodcast(state);
    assert.equal(next.kind === "episode" && next.episode.id !== first.episode.id, true);
    assert.equal(derive(state, day).xp, 0);
    assert.equal(listenedCount(state), 0);
  });

  it("fusionne l'historique entre appareils et migre la lecture", () => {
    const a = listenPodcast(fresh(day), EPISODES[0].id, day, NOW);
    const b = listenPodcast(fresh(day), EPISODES[1].id, day, NOW);
    assert.equal(mergeStates(a, b).podcastLog.length, 2);
    const legacy = fresh("2026-11-20");
    const old = {
      ...legacy,
      quests: legacy.quests.filter((quest) => quest.id !== ID.podcast && quest.id !== ID.podcastMain),
    };
    const migrated = normalizeState(JSON.parse(JSON.stringify(old)), "2026-12-05");
    assert.equal(migrated.quests.some((quest) => quest.id === ID.podcast && !quest.deletedAt), true);
    assert.equal(migrated.quests.some((quest) => quest.id === ID.podcastMain && !quest.deletedAt), true);
    assert.deepEqual(migrated.podcastLog, []);
  });

  it("n'utilise que des liens YouTube et des émissions connues", () => {
    assert.equal(EPISODES.length >= 30, true);
    assert.equal(new Set(EPISODES.map((episode) => episode.id)).size, EPISODES.length);
    for (const episode of EPISODES) {
      assert.match(episode.youtube, /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/);
      assert.ok(SHOWS[episode.show], episode.show);
      assert.ok(episode.minutes > 0 && episode.why.length > 20);
    }
    for (const show of Object.values(SHOWS)) {
      assert.match(show.youtube, /^https:\/\/www\.youtube\.com\//);
      if (show.amazon) assert.match(show.amazon, /^https:\/\/music\.amazon\.fr\/podcasts\//);
    }
  });
});
