export type StatKey = "force" | "endurance" | "intelligence" | "richesse" | "discipline";

export type Rank = "E" | "D" | "C" | "B" | "A" | "S";

export type ModuleId =
  | "sport"
  | "routine"
  | "lecture"
  | "argent"
  | "vinted"
  | "principale"
  | "custom";

export type QuestKind = "daily" | "main";

export type Track = "check" | "reps" | "minutes";

export type Metric = "sport-days" | "savings-eur" | "books" | "routine-days";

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

export interface Saving {
  id: string;
  date: string;
  amount: number;
  note: string;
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
  earnings: Earning[];
  books: Book[];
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

export const MAIN_DEADLINE = "2027-12-31";

export const ID = {
  pompes: "sport-pompes",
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
