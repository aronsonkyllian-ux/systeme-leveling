import { monthOf, uid } from "@/lib/dates";
import { alive, daysBetween, softDeleteById, upsertById } from "@/lib/finance";
import type { PersoCareKind, PersoHabit, PersoState, WeightEntry } from "@/lib/types";

/** Date officielle de démarrage du sport et des protéines. */
export const SPORT_START_DATE = "2027-01-01";

export const ROUTINE_STRETCH_ID = "stretching";
export const ROUTINE_PROTEIN_ID = "protein";
/** Barre protéinée, 1 par jour (v17) — id distinct de ROUTINE_PROTEIN_ID. */
export const ROUTINE_PROTEIN_BAR_ID = "protein-bar";

export function isBeforeSportStart(today: string): boolean {
  return today < SPORT_START_DATE;
}

export function getDayDoneSet(perso: PersoState, date: string): Set<string> {
  const entry = perso.dailyLogs.find((item) => item.date === date);
  return new Set(entry?.done ?? []);
}

export function toggleDayItem(perso: PersoState, date: string, itemId: string, now: string): PersoState {
  const existing = perso.dailyLogs.find((item) => item.date === date);
  const current = new Set(existing?.done ?? []);
  if (current.has(itemId)) current.delete(itemId);
  else current.add(itemId);
  const updated = { date, done: [...current].sort(), updatedAt: now };
  const dailyLogs = existing
    ? perso.dailyLogs.map((item) => (item.date === date ? updated : item))
    : [...perso.dailyLogs, updated];
  return { ...perso, dailyLogs };
}

export function updateExercises(
  perso: PersoState,
  drafts: { id: string; name: string; detail: string }[],
  now: string,
): PersoState {
  const exercises = perso.exercises.map((item) => {
    const found = drafts.find((draft) => draft.id === item.id);
    if (!found) return item;
    const name = found.name.trim() || item.name;
    const detail = found.detail.trim();
    if (name === item.name && detail === item.detail) return item;
    return { ...item, name, detail, updatedAt: now };
  });
  return { ...perso, exercises };
}

/** Le rasage reste « Fait » tant que moins de 7 jours se sont écoulés depuis le dernier rasage. */
export const SHAVE_INTERVAL_DAYS = 7;

export interface CareStatus {
  doneNow: boolean;
  lastDate: string | null;
  currentIds: string[];
}

export function careStatus(perso: PersoState, kind: PersoCareKind, today: string): CareStatus {
  const list = alive(perso.careEvents)
    .filter((item) => item.kind === kind)
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
  const lastDate = list[0]?.date ?? null;
  const currentMonth = monthOf(today);
  // Rasage : « Fait » pendant 7 jours glissants après le dernier rasage (pas la semaine calendaire).
  // Voiture : mois calendaire.
  const current = list.filter((item) => {
    if (kind !== "shave") return monthOf(item.date) === currentMonth;
    const elapsed = daysBetween(item.date, today);
    return elapsed >= 0 && elapsed < SHAVE_INTERVAL_DAYS;
  });
  return {
    doneNow: current.length > 0,
    lastDate,
    currentIds: current.map((item) => item.id),
  };
}

export function toggleCare(perso: PersoState, kind: PersoCareKind, today: string, now: string): PersoState {
  const status = careStatus(perso, kind, today);
  if (status.doneNow) {
    let careEvents = perso.careEvents;
    for (const id of status.currentIds) careEvents = softDeleteById(careEvents, id, now);
    return { ...perso, careEvents };
  }
  return {
    ...perso,
    careEvents: upsertById(perso.careEvents, {
      id: uid(),
      kind,
      date: today,
      updatedAt: now,
      deletedAt: null,
    }),
  };
}

export function sortedWeights(perso: PersoState): WeightEntry[] {
  return alive(perso.weights).sort((a, b) => a.date.localeCompare(b.date) || a.updatedAt.localeCompare(b.updatedAt));
}

export function addWeight(perso: PersoState, date: string, kg: number, now: string): PersoState {
  const clean = Math.round(kg * 10) / 10;
  return {
    ...perso,
    weights: upsertById(perso.weights, {
      id: uid(),
      date,
      kg: clean,
      updatedAt: now,
      deletedAt: null,
    }),
  };
}

export function deleteWeight(perso: PersoState, id: string, now: string): PersoState {
  return { ...perso, weights: softDeleteById(perso.weights, id, now) };
}

export function setTargetWeight(perso: PersoState, target: number | null, now: string): PersoState {
  return {
    ...perso,
    targetWeight: target == null ? null : Math.round(target * 10) / 10,
    targetWeightUpdatedAt: now,
  };
}

export function parseWeight(input: string): number | null {
  const cleaned = input.trim().replace(/\s/g, "").replace(/kg$/i, "").replace(",", ".");
  if (!cleaned) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 25 || value > 250) return null;
  return Math.round(value * 10) / 10;
}

export function formatKg(kg: number): string {
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1, minimumFractionDigits: kg % 1 === 0 ? 0 : 1 }).format(kg)} kg`;
}

/* ---------- Santé du jour (v16) ---------- */

export function activeHabits(perso: PersoState): PersoHabit[] {
  return alive(perso.healthHabits ?? []).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function addHabit(perso: PersoState, name: string, detail: string, now: string): PersoState {
  const clean = name.trim();
  if (!clean) return perso;
  const list = perso.healthHabits ?? [];
  const order = list.reduce((max, item) => Math.max(max, item.order), -1) + 1;
  return {
    ...perso,
    healthHabits: upsertById(list, { id: "habit-" + uid(), name: clean, detail: detail.trim(), order, updatedAt: now, deletedAt: null }),
  };
}

export function updateHabit(perso: PersoState, id: string, name: string, detail: string, now: string): PersoState {
  const list = perso.healthHabits ?? [];
  const found = list.find((item) => item.id === id);
  const clean = name.trim();
  if (!found || !clean) return perso;
  if (found.name === clean && found.detail === detail.trim()) return perso;
  return { ...perso, healthHabits: upsertById(list, { ...found, name: clean, detail: detail.trim(), updatedAt: now }) };
}

export function deleteHabit(perso: PersoState, id: string, now: string): PersoState {
  return { ...perso, healthHabits: softDeleteById(perso.healthHabits ?? [], id, now) };
}

export interface RingProgress {
  done: number;
  total: number;
  includesSport: boolean;
}

/** Avant le 1er janvier 2027 : seulement Santé du jour. Ensuite : Santé + Sport & masse. */
export function ringProgress(perso: PersoState, today: string): RingProgress {
  const done = getDayDoneSet(perso, today);
  const includesSport = !isBeforeSportStart(today);
  const ids = activeHabits(perso).map((item) => item.id);
  if (includesSport) ids.push(...perso.exercises.map((item) => item.id), ROUTINE_PROTEIN_ID, ROUTINE_PROTEIN_BAR_ID);
  const unique = [...new Set(ids)];
  return { done: unique.filter((id) => done.has(id)).length, total: unique.length, includesSport };
}
