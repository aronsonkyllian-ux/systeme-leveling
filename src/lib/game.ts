import { addDays } from "@/lib/dates";
import { buildDefaultQuests, buildPodcastQuests, buildSessionQuests, createInitialState } from "@/lib/defaults";
import {
  ID,
  SESSION_PENALTY_XP,
  STAT_LABELS,
  type AppState,
  type Completion,
  type Metric,
  type ModuleId,
  type Quest,
  type Rank,
  type StatKey,
} from "@/lib/types";

export const BASE_STATS: Record<StatKey, number> = {
  force: 10,
  endurance: 10,
  intelligence: 10,
  richesse: 10,
  discipline: 10,
};

export const RANK_TITLES: Record<Rank, string> = {
  E: "Chasseur éveillé",
  D: "Chasseur de rang D",
  C: "Chasseur confirmé",
  B: "Chasseur d'élite",
  A: "Chasseur de rang national",
  S: "Monarque des ombres",
};

export function xpToAdvance(level: number): number {
  return 80 + (level - 1) * 35;
}

export function levelFromTotalXp(totalXp: number): { level: number; into: number; need: number } {
  let level = 1;
  let left = Math.max(0, Math.floor(totalXp));
  while (level < 200) {
    const need = xpToAdvance(level);
    if (left < need) return { level, into: left, need };
    left -= need;
    level += 1;
  }
  return { level, into: 0, need: xpToAdvance(level) };
}

export function rankForLevel(level: number): Rank {
  if (level >= 41) return "S";
  if (level >= 31) return "A";
  if (level >= 21) return "B";
  if (level >= 13) return "C";
  if (level >= 6) return "D";
  return "E";
}

export function completionId(questId: string, date: string): string {
  return `${questId}@${date}`;
}

export function titleFor(state: AppState, rank: Rank): string {
  const custom = state.player.customTitle?.trim();
  return custom ? custom : RANK_TITLES[rank];
}

export function livingQuests(state: AppState): Quest[] {
  return state.quests.filter((quest) => !quest.deletedAt && !quest.archived);
}

export function questsFor(state: AppState, module: ModuleId, kind?: Quest["kind"]): Quest[] {
  return livingQuests(state)
    .filter((quest) => quest.module === module && (!kind || quest.kind === kind))
    .sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, "fr"));
}

export function completionOn(state: AppState, questId: string, date: string): Completion | undefined {
  const found = state.completions.find((item) => item.id === completionId(questId, date));
  if (!found || found.deletedAt) return undefined;
  return found;
}

export function isQuestDoneOn(state: AppState, quest: Quest, date: string): boolean {
  const completion = completionOn(state, quest.id, date);
  if (!completion) return false;
  if (quest.track === "minutes" && quest.target) return (completion.value ?? 0) >= quest.target;
  return true;
}

function appliesOn(quest: Quest, date: string): boolean {
  return quest.createdOn <= date;
}

export function requiredDailies(state: AppState, date?: string): Quest[] {
  return livingQuests(state).filter(
    (quest) =>
      quest.kind === "daily" &&
      quest.required &&
      (date === undefined || appliesOn(quest, date)),
  );
}

export function isSuccessfulDay(state: AppState, date: string): boolean {
  const required = requiredDailies(state, date);
  if (required.length === 0) return false;
  return required.every((quest) => isQuestDoneOn(state, quest, date));
}

/** Les blocs de la séance du jour : quêtes Sport quotidiennes à répétitions et obligatoires. */
export function sportBlocks(state: AppState, date?: string): Quest[] {
  return livingQuests(state)
    .filter(
      (quest) =>
        quest.module === "sport" &&
        quest.kind === "daily" &&
        quest.track === "reps" &&
        quest.required &&
        (date === undefined || appliesOn(quest, date)),
    )
    .sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, "fr"));
}

export function isSessionDone(state: AppState, date: string): boolean {
  const blocks = sportBlocks(state, date);
  if (blocks.length === 0) return false;
  return blocks.every((quest) => isQuestDoneOn(state, quest, date));
}

/**
 * Jours passés (aujourd'hui exclu) dont la séance n'a pas été validée.
 * Calculé à partir des validations : rien n'est stocké, donc rien ne peut être compté deux fois
 * et valider un ancien jour retire sa pénalité.
 */
export function missedSessionDays(state: AppState, today: string): string[] {
  const blocks = sportBlocks(state);
  if (blocks.length === 0) return [];
  const first = blocks.map((quest) => quest.createdOn).sort()[0];
  let cursor = first > state.player.startedOn ? first : state.player.startedOn;
  const missed: string[] = [];
  for (let guard = 0; guard < 1000 && cursor < today; guard += 1) {
    if (sportBlocks(state, cursor).length > 0 && !isSessionDone(state, cursor)) missed.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return missed;
}

export function sessionPenaltyXp(state: AppState, today: string): number {
  return missedSessionDays(state, today).length * SESSION_PENALTY_XP;
}

export function validateSession(
  state: AppState,
  date: string,
  values: Record<string, number>,
  now: string,
): AppState {
  let next = state;
  for (const block of sportBlocks(state)) {
    next = setQuestDone(next, block.id, date, values[block.id] ?? block.target ?? 1, now);
  }
  return next;
}

export function clearSession(state: AppState, date: string, now: string): AppState {
  let next = state;
  for (const block of sportBlocks(state)) next = clearQuestDone(next, block.id, date, now);
  return next;
}

export function raiseSessionTargets(state: AppState, now: string): AppState {
  let next = state;
  for (const block of sportBlocks(state)) {
    if (block.progressive) next = bumpTarget(next, block.id, now);
  }
  return next;
}

export function computeStreak(state: AppState, today: string): number {
  let cursor = isSuccessfulDay(state, today) ? today : addDays(today, -1);
  let streak = 0;
  for (let guard = 0; guard < 800; guard += 1) {
    if (cursor < state.player.startedOn) break;
    if (!isSuccessfulDay(state, cursor)) break;
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

function moduleDayComplete(state: AppState, module: ModuleId, date: string): boolean {
  const required = livingQuests(state).filter(
    (quest) => quest.module === module && quest.kind === "daily" && quest.required && appliesOn(quest, date),
  );
  if (required.length === 0) return false;
  return required.every((quest) => isQuestDoneOn(state, quest, date));
}

function countModuleDays(state: AppState, module: ModuleId, from: string, to: string): number {
  let count = 0;
  let cursor = from;
  for (let guard = 0; guard < 800 && cursor <= to; guard += 1) {
    if (moduleDayComplete(state, module, cursor)) count += 1;
    cursor = addDays(cursor, 1);
  }
  return count;
}

export function mainProgress(state: AppState, quest: Quest, today: string): { current: number; target: number } {
  const target = quest.goalTarget ?? 0;
  const start = state.player.startedOn;
  const end = [quest.deadline ?? "2027-12-31", today].sort()[0];
  if (!quest.metric || end < start) return { current: 0, target };
  if (quest.metric === "sport-days") return { current: countModuleDays(state, "sport", start, end), target };
  if (quest.metric === "routine-days") return { current: countModuleDays(state, "routine", start, end), target };
  if (quest.metric === "savings-eur") {
    const current = state.savings
      .filter((item) => !item.deletedAt && item.date >= start && item.date <= (quest.deadline ?? end))
      .reduce((sum, item) => sum + item.amount, 0);
    return { current: Math.round(current * 100) / 100, target };
  }
  if (quest.metric === "podcasts") {
    const deadline = quest.deadline ?? end;
    const current = (state.podcastLog ?? []).filter(
      (entry) => !entry.deletedAt && entry.status === "listened" && entry.date >= start && entry.date <= deadline,
    ).length;
    return { current, target };
  }
  if (quest.metric === "books") {
    const deadline = quest.deadline ?? end;
    const current = state.books.filter((book) => {
      if (book.deletedAt || book.status !== "termine") return false;
      const finished = book.finishedOn;
      if (!finished) return false;
      return finished >= start && finished <= deadline;
    }).length;
    return { current, target };
  }
  return { current: 0, target };
}

export function xpForCompletion(quest: Quest, completion: Completion): { xp: number; stat: StatKey | null; statGain: number } {
  if (quest.track === "minutes" && quest.target) {
    const ratio = Math.min(1, Math.max(0, (completion.value ?? 0) / quest.target));
    const xp = Math.round(quest.xp * ratio);
    const full = ratio >= 1;
    return { xp, stat: full ? quest.stat : null, statGain: full ? quest.statGain : 0 };
  }
  return { xp: quest.xp, stat: quest.stat, statGain: quest.statGain };
}

export interface Derived {
  xp: number;
  level: number;
  into: number;
  need: number;
  rank: Rank;
  title: string;
  stats: Record<StatKey, number>;
  streak: number;
  penaltyXp: number;
  requiredTotal: number;
  requiredDone: number;
  power: number;
}

export function derive(state: AppState, today: string): Derived {
  let xp = 0;
  const stats = { ...BASE_STATS };
  const questById = new Map(state.quests.map((quest) => [quest.id, quest]));

  for (const completion of state.completions) {
    if (completion.deletedAt) continue;
    const quest = questById.get(completion.questId);
    if (!quest || quest.kind === "main") continue;
    const gain = xpForCompletion(quest, completion);
    xp += gain.xp;
    if (gain.stat && gain.statGain) stats[gain.stat] += gain.statGain;
  }

  for (const book of state.books) {
    if (book.deletedAt || book.status !== "termine") continue;
    xp += 50;
    stats.intelligence += 2;
  }

  for (const achievement of state.achievements) {
    if (achievement.deletedAt) continue;
    const quest = questById.get(achievement.questId);
    xp += quest?.xp ?? 200;
    if (quest?.stat && quest.statGain) stats[quest.stat] += quest.statGain;
  }

  const penaltyXp = sessionPenaltyXp(state, today);
  xp = Math.max(0, xp - penaltyXp);

  const { level, into, need } = levelFromTotalXp(xp);
  const rank = rankForLevel(level);
  const required = requiredDailies(state, today);
  const requiredDone = required.filter((quest) => isQuestDoneOn(state, quest, today)).length;
  const power = Object.values(stats).reduce((sum, value) => sum + value, 0);

  return {
    xp,
    level,
    into,
    need,
    rank,
    title: titleFor(state, rank),
    stats,
    streak: computeStreak(state, today),
    penaltyXp,
    requiredTotal: required.length,
    requiredDone,
    power,
  };
}

export function booksFinishedInYear(state: AppState, year: number): number {
  const prefix = String(year);
  return state.books.filter(
    (book) => !book.deletedAt && book.status === "termine" && book.finishedOn?.startsWith(prefix),
  ).length;
}

export function setQuestDone(
  state: AppState,
  questId: string,
  date: string,
  value: number | null,
  now: string,
): AppState {
  const quest = state.quests.find((item) => item.id === questId && !item.deletedAt);
  if (!quest) return state;
  const id = completionId(questId, date);
  const next: Completion = { id, questId, date, value, updatedAt: now, deletedAt: null };
  const exists = state.completions.some((item) => item.id === id);
  return {
    ...state,
    completions: exists
      ? state.completions.map((item) => (item.id === id ? next : item))
      : [...state.completions, next],
  };
}

export function clearQuestDone(state: AppState, questId: string, date: string, now: string): AppState {
  const id = completionId(questId, date);
  if (!state.completions.some((item) => item.id === id)) return state;
  return {
    ...state,
    completions: state.completions.map((item) =>
      item.id === id ? { ...item, deletedAt: now, updatedAt: now } : item,
    ),
  };
}

export function saveQuestRecord(state: AppState, quest: Quest): AppState {
  const exists = state.quests.some((item) => item.id === quest.id);
  return {
    ...state,
    quests: exists ? state.quests.map((item) => (item.id === quest.id ? quest : item)) : [...state.quests, quest],
  };
}

export function deleteQuest(state: AppState, id: string, now: string): AppState {
  return {
    ...state,
    quests: state.quests.map((quest) =>
      quest.id === id ? { ...quest, deletedAt: now, updatedAt: now } : quest,
    ),
  };
}

export function bumpTarget(state: AppState, id: string, now: string): AppState {
  return {
    ...state,
    quests: state.quests.map((quest) => {
      if (quest.id !== id || quest.target == null) return quest;
      const increment = quest.increment > 0 ? quest.increment : 1;
      return { ...quest, target: quest.target + increment, updatedAt: now };
    }),
  };
}

export function patchPlayer(state: AppState, patch: Partial<AppState["player"]>, now: string): AppState {
  return { ...state, player: { ...state.player, ...patch, updatedAt: now } };
}

export function patchSettings(state: AppState, patch: Partial<AppState["settings"]>, now: string): AppState {
  return { ...state, settings: { ...state.settings, ...patch, updatedAt: now } };
}

export function pendingAchievements(state: AppState, today: string): Quest[] {
  return livingQuests(state).filter((quest) => {
    if (quest.kind !== "main" || !quest.goalTarget || quest.goalTarget <= 0) return false;
    const progress = mainProgress(state, quest, today);
    if (progress.current < progress.target) return false;
    return !state.achievements.some((item) => item.id === quest.id && !item.deletedAt);
  });
}

export function withAchievements(
  state: AppState,
  today: string,
  now: string,
): { state: AppState; unlocked: Quest[] } {
  const unlocked = pendingAchievements(state, today);
  if (unlocked.length === 0) return { state, unlocked };
  const achievements = [...state.achievements];
  for (const quest of unlocked) {
    const index = achievements.findIndex((item) => item.id === quest.id);
    const next = { id: quest.id, questId: quest.id, unlockedAt: now, updatedAt: now, deletedAt: null };
    if (index === -1) achievements.push(next);
    else achievements[index] = next;
  }
  return { state: { ...state, achievements }, unlocked };
}

export function restoreDefaults(state: AppState, today: string, now: string): AppState {
  const defaults = buildDefaultQuests(state.player.startedOn, now);
  const known = new Set(state.quests.map((quest) => quest.id));
  let quests = state.quests.map((quest) => {
    const fallback = defaults.find((item) => item.id === quest.id);
    if (!fallback || (!quest.deletedAt && !quest.archived)) return quest;
    return { ...quest, deletedAt: null, archived: false, createdOn: today, updatedAt: now };
  });
  for (const fallback of defaults) {
    if (!known.has(fallback.id)) {
      quests = [...quests, { ...fallback, createdOn: today, createdAt: now, updatedAt: now }];
    }
  }
  return { ...state, quests };
}

export function rewardLabel(quest: Quest, completion?: Completion): string {
  if (!completion) return `+${quest.xp} XP`;
  const gain = xpForCompletion(quest, completion);
  const stat = gain.stat ? ` · ${STAT_LABELS[gain.stat]} +${gain.statGain}` : "";
  return `+${gain.xp} XP${stat}`;
}

const SPORT_MIGRATION_STAMP = "2026-12-05T09:00:00.000Z";
const SPORT_MIGRATION_DAY = "2026-12-06";
const OLD_SPORT_IDS = [ID.squats, ID.gainage, ID.lombaires, ID.curls];

const OLD_TEXTS: Record<string, [string, string]> = {
  [ID.pompes]: [
    "Mains au sol, corps gainé. Quelques répétitions propres suffisent.",
    "Total de la journée, à faire d'un coup ou en plusieurs fois. Sur les genoux si c'est trop dur.",
  ],
  [ID.exos]: [
    "La séance courte. Le détail des répétitions se valide dans Sport.",
    "Un petit mouvement au réveil. La séance du jour se valide dans Sport.",
  ],
  [ID.gains]: [
    "Même 0 €. Le montant rejoint les revenus du mois dans Argent.",
    "Même 0 €. Les ventes Vinted restent à part du budget du mois.",
  ],
};

/**
 * Passe les anciennes données à la séance Pompes / Abdos / Jambes / Étirements.
 * Idempotent : ne fait rien dès que le bloc « Jambes » existe (même supprimé).
 * Les anciennes validations restent, donc l'XP déjà gagné aussi.
 */
export function migrateSport(state: AppState): AppState {
  if (state.quests.some((quest) => quest.id === ID.jambes)) return state;
  const stamp = SPORT_MIGRATION_STAMP;
  const start = SPORT_MIGRATION_DAY > state.player.startedOn ? SPORT_MIGRATION_DAY : state.player.startedOn;
  let quests = state.quests.map((quest) => {
    if (OLD_SPORT_IDS.includes(quest.id as (typeof OLD_SPORT_IDS)[number]) && !quest.deletedAt) {
      return { ...quest, deletedAt: stamp, updatedAt: stamp };
    }
    // Pompes reste le même bloc, mais la séance (et sa pénalité) ne démarre qu'à la date de migration.
    if (quest.id === ID.pompes) {
      const text = OLD_TEXTS[ID.pompes];
      const description = quest.description === text[0] ? text[1] : quest.description;
      return { ...quest, description, createdOn: start > quest.createdOn ? start : quest.createdOn, updatedAt: stamp };
    }
    const text = OLD_TEXTS[quest.id];
    if (text && quest.description === text[0]) return { ...quest, description: text[1], updatedAt: stamp };
    return quest;
  });
  const known = new Set(quests.map((quest) => quest.id));
  for (const fresh of buildSessionQuests(start, stamp)) {
    if (!known.has(fresh.id)) quests = [...quests, fresh];
  }
  return { ...state, quests };
}

/**
 * Remplace la lecture par le Podcast : les quêtes de lecture et la bibliothèque sont retirées
 * (les livres déjà terminés gardent leur XP). Idempotent : s'arrête dès que la quête Podcast existe.
 */
export function migratePodcast(state: AppState): AppState {
  if (state.quests.some((quest) => quest.id === ID.podcast)) return state;
  const stamp = SPORT_MIGRATION_STAMP;
  const start = SPORT_MIGRATION_DAY > state.player.startedOn ? SPORT_MIGRATION_DAY : state.player.startedOn;
  const retired: string[] = [ID.minutes, ID.lectureRoutine, ID.biblio];
  let quests = state.quests.map((quest) =>
    retired.includes(quest.id) && !quest.deletedAt ? { ...quest, deletedAt: stamp, updatedAt: stamp } : quest,
  );
  const known = new Set(quests.map((quest) => quest.id));
  for (const fresh of buildPodcastQuests(start, stamp)) {
    if (!known.has(fresh.id)) quests = [...quests, fresh];
  }
  return { ...state, quests };
}

export function normalizeState(raw: unknown, today: string): AppState {
  const base = createInitialState(today);
  if (!raw || typeof raw !== "object") return base;
  const source = raw as Partial<AppState>;
  const list = <T>(value: unknown, fallback: T[]): T[] => (Array.isArray(value) ? (value as T[]) : fallback);
  return migratePodcast(migrateSport({
    version: 1,
    player: { ...base.player, ...(source.player ?? {}) },
    settings: { ...base.settings, ...(source.settings ?? {}) },
    quests: list<Quest>(source.quests, base.quests).filter((quest) => quest && typeof quest.id === "string"),
    completions: list<Completion>(source.completions, []).filter((item) => item && typeof item.id === "string"),
    fixedExpenses: list(source.fixedExpenses, []),
    expenses: list(source.expenses, []),
    salaries: list(source.salaries, []),
    savings: list(source.savings, []),
    savingsGoals: list(source.savingsGoals, []),
    earnings: list(source.earnings, []),
    cryptoBuys: list(source.cryptoBuys, []),
    books: list(source.books, []),
    podcastLog: list(source.podcastLog, []),
    categoryBudgets: list(source.categoryBudgets, []),
    achievements: list(source.achievements, []),
  }));
}

export type { Metric };
