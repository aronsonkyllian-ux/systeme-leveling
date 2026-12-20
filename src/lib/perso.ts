import { monthOf, uid, weekStartISO } from "@/lib/dates";
import { alive, softDeleteById, upsertById } from "@/lib/finance";
import type { PersoCareKind, PersoState, WeightEntry } from "@/lib/types";

/** Date officielle de démarrage du sport et des protéines. */
export const SPORT_START_DATE = "2027-01-01";

export const ROUTINE_STRETCH_ID = "stretching";
export const ROUTINE_PROTEIN_ID = "protein";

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
  const currentWeek = weekStartISO(today);
  const currentMonth = monthOf(today);
  const current = list.filter((item) =>
    kind === "shave" ? weekStartISO(item.date) === currentWeek : monthOf(item.date) === currentMonth,
  );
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
