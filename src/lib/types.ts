export const STATE_VERSION = 2 as const;

export type Bucket = "besoins" | "envies" | "epargne";

export type Useful = "utile" | "inutile" | "neutre";

export type FixedKind = "fixe" | "abonnement";

export type ProjectKind = "vacances" | "urgence" | "autre";

export type VersementAccount = "trade-republic" | "crypto";

export type HoldingKind = "stock" | "crypto";

export interface Holding extends Tracked {
  ticker: string;
  name: string;
  kind: HoldingKind;
  /** Plateforme (ex. Trade Republic, OKX). */
  account: string;
  quantity: number;
  /** Prix de revient unitaire moyen en € (frais inclus). */
  avgPriceEur: number;
  /** Date d'achat facultative AAAA-MM-JJ. */
  boughtOn?: string | null;
}

interface Tracked {
  id: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Profile {
  name: string;
  startedOn: string;
  updatedAt: string;
}

export interface Planned {
  /** Versement prévu chaque mois sur Trade Republic. */
  tradeRepublic: number;
  /** Versement prévu chaque mois en crypto. */
  crypto: number;
  /** Somme prévue chaque mois pour les projets. */
  projects: number;
}

export interface Settings {
  /** Jour du mois où la paye arrive (1 à 31). */
  payDay: number;
  planned: Planned;
  /** Salaire mensuel habituel, utilisé pour les mois sans paye saisie (à partir de salaryFromMonth). */
  monthlySalary?: number | null;
  salaryFromMonth?: string | null;
  updatedAt: string;
}

export interface Category extends Tracked {
  name: string;
  icon: string;
  bucket: Bucket;
  /** Plafond mensuel des dépenses variables, ou null. */
  cap: number | null;
  sort: number;
}

export interface Salary extends Tracked {
  /** L'identifiant est le mois, au format AAAA-MM. */
  month: string;
  amount: number;
}

export interface FixedExpense extends Tracked {
  name: string;
  amount: number;
  category: string;
  kind: FixedKind;
  /** Jour de prélèvement, facultatif. */
  debitDay: number | null;
  fromMonth: string;
  untilMonth: string | null;
}

/** Rentrée d'argent qui revient chaque mois, en plus de la paye (ex. participation de sa femme). */
export interface RecurringIncome extends Tracked {
  name: string;
  amount: number;
  /** Jour du mois où l'argent arrive, facultatif. */
  day: number | null;
  fromMonth: string;
  untilMonth: string | null;
}

/** Solde réel du compte en banque relevé à une date. */
export interface AccountBalance {
  amount: number;
  /** Date du relevé, AAAA-MM-JJ. */
  date: string;
  updatedAt: string;
}

export interface Expense extends Tracked {
  date: string;
  amount: number;
  category: string;
  note: string;
  useful: Useful;
}

export interface Project extends Tracked {
  name: string;
  kind: ProjectKind;
  /** Montant visé choisi par Kyllian ; null tant qu'il n'est pas fixé. */
  target: number | null;
  deadline: string | null;
  createdOn: string;
  sort: number;
}

export interface Contribution extends Tracked {
  projectId: string;
  date: string;
  amount: number;
  note: string;
}

export interface Versement extends Tracked {
  date: string;
  account: VersementAccount;
  amount: number;
  note: string;
}

export interface PersoExercise {
  id: string;
  name: string;
  detail: string;
  updatedAt: string;
}

export interface PersoDayLog {
  /** Date locale AAAA-MM-JJ (sert d'identifiant). */
  date: string;
  /** Identifiants cochés ce jour (exo-1..3, stretching, protein). */
  done: string[];
  updatedAt: string;
}

export type PersoCareKind = "shave" | "car-interior" | "car-exterior";

export interface PersoCareEvent extends Tracked {
  kind: PersoCareKind;
  date: string;
}

export interface WeightEntry extends Tracked {
  date: string;
  kg: number;
}

export interface PersoHabit extends Tracked {
  name: string;
  detail: string;
  /** Ordre d'affichage. */
  order: number;
}

export interface PersoState {
  exercises: PersoExercise[];
  /** Habitudes « Santé du jour » (v16), éditables. */
  healthHabits: PersoHabit[];
  dailyLogs: PersoDayLog[];
  careEvents: PersoCareEvent[];
  weights: WeightEntry[];
  targetWeight: number | null;
  targetWeightUpdatedAt: string;
}

/** Marqueurs internes (migrations ponctuelles), fusionnés entre appareils. */
export interface Meta {
  /** Horodatage de l'import unique des charges fixes de décembre 2026. */
  seedFixed2026_12?: string;
  /** Horodatage de l'import unique de la participation de sa femme et du solde du 2026-12-17. */
  seedIncomeBalance2026_12?: string;
  /** Horodatage du décalage unique de la participation de sa femme à janvier 2027. */
  seedWifeIncome2027_01?: string;
  /** Horodatage de l'import unique du salaire (3 400 € le 3) et du remboursement papa. */
  seedSalary2027_01?: string;
  /** Correction unique du 2026-12-17 : horodatage à partir duquel les mouvements datés du jour du solde comptent. */
  balanceMovesFrom2026_12?: string;
  /** Migration unique v15 : intégration de la participation femme (-700 €) dans les charges fixes dès 2027-01. */
  seedWifeIntoFixed2027_01?: string;
  /** Migration unique v15 : import initial du portefeuille Trade Republic + OKX. */
  seedPortfolio2026_12?: string;
}

export interface AppState {
  version: typeof STATE_VERSION;
  meta?: Meta;
  profile: Profile;
  settings: Settings;
  categories: Category[];
  salaries: Salary[];
  /** Absent dans les sauvegardes d'avant le 2026-12-17. */
  recurringIncomes?: RecurringIncome[];
  /** Absent tant qu'aucun solde n'a été saisi. */
  balance?: AccountBalance | null;
  fixedExpenses: FixedExpense[];
  expenses: Expense[];
  projects: Project[];
  contributions: Contribution[];
  versements: Versement[];
  holdings?: Holding[];
  perso: PersoState;
}

export const BUCKET_LABELS: Record<Bucket, string> = {
  besoins: "Besoins",
  envies: "Envies",
  epargne: "Épargne et investissement",
};

export const BUCKET_TARGETS: Record<Bucket, number> = {
  besoins: 0.5,
  envies: 0.3,
  epargne: 0.2,
};

export const ACCOUNT_LABELS: Record<VersementAccount, string> = {
  "trade-republic": "Trade Republic",
  crypto: "Crypto",
};

export const PROJECT_IDS = {
  vacances: "projet-vacances-annee",
  superVacances: "projet-super-vacances",
  urgence: "projet-fonds-urgence",
  epargne: "projet-epargne-libre",
} as const;
