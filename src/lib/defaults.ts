import type { Bucket, Category, PersoExercise, PersoState, Project, Settings } from "@/lib/types";
import { PROJECT_IDS } from "@/lib/types";

/** Horodatage fixe des éléments créés par défaut : deux appareils produisent le même état. */
export const SEED_STAMP = "2026-12-16T00:00:00.000Z";

export const DEFAULT_CATEGORIES: { name: string; icon: string; bucket: Bucket }[] = [
  { name: "Alimentation", icon: "courses", bucket: "besoins" },
  { name: "Logement", icon: "maison", bucket: "besoins" },
  { name: "Transport", icon: "voiture", bucket: "besoins" },
  { name: "Santé", icon: "sante", bucket: "besoins" },
  { name: "Restaurants", icon: "resto", bucket: "envies" },
  { name: "Sorties", icon: "sortie", bucket: "envies" },
  { name: "Shopping", icon: "shopping", bucket: "envies" },
  { name: "Abonnements", icon: "abonnement", bucket: "envies" },
  { name: "Loisirs", icon: "loisirs", bucket: "envies" },
  { name: "Cadeaux", icon: "cadeau", bucket: "envies" },
  { name: "Autre", icon: "autre", bucket: "envies" },
];

export function slug(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "categorie"
  );
}

export function categoryId(name: string): string {
  return `cat-${slug(name)}`;
}

export function defaultCategories(): Category[] {
  return DEFAULT_CATEGORIES.map((item, index) => ({
    id: categoryId(item.name),
    name: item.name,
    icon: item.icon,
    bucket: item.bucket,
    cap: null,
    sort: (index + 1) * 10,
    updatedAt: SEED_STAMP,
    deletedAt: null,
  }));
}

export function defaultProjects(today: string): Project[] {
  const base = { target: null, deadline: null, createdOn: today, updatedAt: SEED_STAMP, deletedAt: null };
  return [
    { ...base, id: PROJECT_IDS.vacances, name: "Vacances de l'année", kind: "vacances", sort: 10 },
    { ...base, id: PROJECT_IDS.superVacances, name: "Super projet vacances", kind: "vacances", sort: 20 },
    { ...base, id: PROJECT_IDS.urgence, name: "Fonds d'urgence", kind: "urgence", sort: 30 },
  ];
}

export function defaultSettings(): Settings {
  return {
    payDay: 1,
    planned: { tradeRepublic: 0, crypto: 0, projects: 0 },
    updatedAt: SEED_STAMP,
  };
}

export function defaultPersoExercises(): PersoExercise[] {
  return [
    { id: "exo-1", name: "Chaise romaine — Tractions ou Dips", detail: "3 × 8–10", updatedAt: SEED_STAMP },
    { id: "exo-2", name: "Haltères — Bras & épaules", detail: "3 × 12", updatedAt: SEED_STAMP },
    { id: "exo-3", name: "Tapis — Abdos / Gainage", detail: "3 × 45 s", updatedAt: SEED_STAMP },
  ];
}

export function defaultPersoState(): PersoState {
  return {
    exercises: defaultPersoExercises(),
    dailyLogs: [],
    careEvents: [],
    weights: [],
    targetWeight: null,
    targetWeightUpdatedAt: SEED_STAMP,
  };
}
