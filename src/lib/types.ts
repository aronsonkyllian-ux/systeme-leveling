export type StatKey = "force" | "endurance" | "intelligence" | "richesse" | "discipline";

export type Rank = "E" | "D" | "C" | "B" | "A" | "S";

export type ModuleId =
  | "sport"
  | "routine"
  | "lecture"
  | "podcast"
  | "argent"
  | "vinted"
  | "principale"
  | "custom";

export type QuestKind = "daily" | "main";

export type Track = "check" | "reps" | "minutes";

export type Metric = "sport-days" | "savings-eur" | "books" | "routine-days" | "podcasts";

export type Useful = "utile" | "inutile" | "neutre";

export interface Quest {
  id: string;
  module: ModuleId;
  kind: QuestKind;
  track: Track;
  title: string;
  description: string;
  xp: number;
  stat: StatKey | null;
  statGain: number;
  target: number | null;
  unit: string | null;
  increment: number;
  required: boolean;
  progressive: boolean;
  metric: Metric | null;
  goalTarget: number | null;
  deadline: string | null;
  sort: number;
  archived: boolean;
  createdOn: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Completion {
  id: string;
  questId: string;
  date: string;
  value: number | null;
  updatedAt: string;
  deletedAt: string | null;
}

export interface PlayerProfile {
  name: string;
  customTitle: string | null;
  wakeTime: string;
  startedOn: string;
  updatedAt: string;
}

export interface Settings {
  sound: boolean;
  yearlyBookGoal: number;
  dailyPopupSeenOn: string | null;
  penaltySeenOn: string | null;
  monthReportSeenFor: string | null;
  updatedAt: string;
}

export interface FixedExpense {
  id: string;
  name: string;
  amount: number;
  category: string;
  fromMonth: string;
  untilMonth: string | null;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Expense {
  id: string;
  date: string;
  amount: number;
  category: string;
  note: string;
  useful: Useful;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Salary {
  id: string;
  month: string;
  amount: number;
  updatedAt: string;
  deletedAt: string | null;
}

export interface SavingsGoal {
  id: string;
  name: string;
  /** Somme visée, choisie par le joueur. */
  target: number;
  createdOn: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Saving {
  id: string;
  date: string;
  amount: number;
  note: string;
  /** Objectif d'épargne auquel cette somme est rattachée, s'il y en a un. */
  goalId?: string | null;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Earning {
  id: string;
  source: "vinted";
  date: string;
  amount: number;
  note: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface CryptoBuy {
  id: string;
  asset: "ETH";
  date: string;
  /** Total dépensé en euros, frais compris. */
  amountEur: number;
  /** Quantité d'ETH reçue. */
  quantity: number;
  /** Frais en euros, déjà inclus dans le montant. */
  fee: number | null;
  note: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface PodcastLogEntry {
  /** Identifiant de l'épisode (vidéo YouTube), ou « show:… » pour un épisode de secours. */
  id: string;
  status: "listened" | "skipped";
  date: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  status: "a_lire" | "en_cours" | "termine";
  finishedOn: string | null;
  updatedAt: string;
  deletedAt: string | null;
}

export interface CategoryBudget {
  id: string;
  category: string;
  amount: number;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Achievement {
  id: string;
  questId: string;
  unlockedAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface AppState {
  version: 1;
  player: PlayerProfile;
  settings: Settings;
  quests: Quest[];
  completions: Completion[];
  fixedExpenses: FixedExpense[];
  expenses: Expense[];
  salaries: Salary[];
  savings: Saving[];
  savingsGoals: SavingsGoal[];
  earnings: Earning[];
  cryptoBuys: CryptoBuy[];
  books: Book[];
  podcastLog: PodcastLogEntry[];
  categoryBudgets: CategoryBudget[];
  achievements: Achievement[];
}

export const STAT_LABELS: Record<StatKey, string> = {
  force: "Force",
  endurance: "Endurance",
  intelligence: "Intelligence",
  richesse: "Richesse",
  discipline: "Discipline",
};

export const MODULE_LABELS: Record<ModuleId, string> = {
  sport: "Sport",
  routine: "Routine du matin",
  lecture: "Lecture",
  podcast: "Podcast",
  argent: "Argent",
  vinted: "Vinted",
  principale: "Quête principale",
  custom: "Personnalisée",
};

export const CATEGORIES = [
  "Alimentation",
  "Restaurants",
  "Transport",
  "Logement",
  "Abonnements",
  "Loisirs",
  "Santé",
  "Business",
  "Shopping",
  "Autre",
] as const;

/** Points retirés pour chaque jour dont la séance de sport n'a pas été validée. */
export const SESSION_PENALTY_XP = 20;

export const MAIN_DEADLINE = "2027-12-31";

export const ID = {
  pompes: "sport-pompes",
  abdos: "sport-abdos",
  jambes: "sport-jambes",
  etirements: "sport-etirements",
  squats: "sport-squats",
  gainage: "sport-gainage",
  lombaires: "sport-lombaires",
  curls: "sport-curls",
  shaker: "sport-shaker",
  lever: "routine-lever",
  eau: "routine-eau",
  telephone: "routine-telephone",
  exos: "routine-exos",
  lectureRoutine: "routine-lecture",
  minutes: "lecture-minutes",
  podcast: "podcast-ecoute",
  podcastMain: "main-podcast",
  depenses: "argent-depenses",
  publier: "vinted-publier",
  remonter: "vinted-remonter",
  messages: "vinted-messages",
  colis: "vinted-colis",
  gains: "vinted-gains",
  corps: "main-corps",
  fortune: "main-fortune",
  biblio: "main-bibliotheque",
  discipline: "main-discipline",
} as const;
