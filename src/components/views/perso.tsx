"use client";

import { useState } from "react";
import { Car, Check, Droplets, Dumbbell, Pencil, Scale, Scissors, Sparkles, Target, Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { Bar, Empty, Glass } from "@/components/kit";
import { formatLongDate, formatShortDate, nowStamp } from "@/lib/dates";
import {
  ROUTINE_PROTEIN_ID,
  ROUTINE_STRETCH_ID,
  addWeight,
  careStatus,
  deleteWeight,
  formatKg,
  getDayDoneSet,
  isBeforeSportStart,
  parseWeight,
  setTargetWeight,
  sortedWeights,
  toggleCare,
  toggleDayItem,
  updateExercises,
} from "@/lib/perso";
import type { PersoCareKind, WeightEntry } from "@/lib/types";

function JanBadge() {
  return (
    <span className="shrink-0 rounded-full border border-amber-300/25 bg-amber-400/12 px-2 py-0.5 text-[11px] font-medium text-amber-200/85">
      Dès janvier
    </span>
  );
}

function RoutineCard() {
  const app = useFinance();
  const perso = app.state.perso;
  const today = app.today;
  const beforeJan = isBeforeSportStart(today);
  const done = getDayDoneSet(perso, today);

  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState(() =>
    perso.exercises.map((item) => ({ id: item.id, name: item.name, detail: item.detail })),
  );

  const totalItems = perso.exercises.length + 2;
  const allIds = [...perso.exercises.map((item) => item.id), ROUTINE_STRETCH_ID, ROUTINE_PROTEIN_ID];
  const doneCount = allIds.filter((id) => done.has(id)).length;

  function toggle(itemId: string) {
    app.update((state) => ({
      ...state,
      perso: toggleDayItem(state.perso, today, itemId, nowStamp()),
    }));
  }

  function startEdit() {
    setDrafts(perso.exercises.map((item) => ({ id: item.id, name: item.name, detail: item.detail })));
    setEditing(true);
  }

  function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    app.update(
      (state) => ({
        ...state,
        perso: updateExercises(state.perso, drafts, nowStamp()),
      }),
      "Exercices mis à jour",
    );
    setEditing(false);
  }

  return (
    <Glass
      className="hero"
      kicker="Routine du jour"
      title={formatLongDate(today)}
      action={
        <span
          className={
            doneCount === totalItems
              ? "shrink-0 rounded-full border border-amber-300/45 bg-amber-400/25 px-3 py-1 text-xs font-semibold tabular-nums text-amber-100"
              : "shrink-0 rounded-full border border-amber-200/20 bg-white/8 px-3 py-1 text-xs font-semibold tabular-nums text-amber-100/90"
          }
        >
          {doneCount} / {totalItems} faits
        </span>
      }
    >
      <Bar value={doneCount} max={totalItems} label="Progression de la routine du jour" />

      <div className="mt-4 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200/75">
          <Dumbbell className="size-3.5" />
          Sport · 3 exercices
        </p>
        {!editing ? (
          <button type="button" className="link-btn inline-flex items-center gap-1 text-xs" onClick={startEdit}>
            <Pencil className="size-3" />
            Modifier les exos
          </button>
        ) : null}
      </div>

      {editing ? (
        <form onSubmit={saveEdit} className="mt-2.5 grid gap-2.5">
          {drafts.map((draft, index) => (
            <div key={draft.id} className="glass-soft grid gap-2 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/70">Exercice {index + 1}</p>
              <input
                type="text"
                className="glass-input"
                value={draft.name}
                placeholder="Nom de l'exercice"
                onChange={(e) =>
                  setDrafts((list) => list.map((item) => (item.id === draft.id ? { ...item, name: e.target.value } : item)))
                }
              />
              <input
                type="text"
                className="glass-input"
                value={draft.detail}
                placeholder="Séries / répétitions (ex. 3 × 12)"
                onChange={(e) =>
                  setDrafts((list) => list.map((item) => (item.id === draft.id ? { ...item, detail: e.target.value } : item)))
                }
              />
            </div>
          ))}
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="submit" className="add-btn">
              Enregistrer
            </button>
            <button type="button" className="ghost-btn" onClick={() => setEditing(false)}>
              Annuler
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-2.5 grid gap-2">
          {perso.exercises.map((exo) => {
            const checked = done.has(exo.id);
            return (
              <button
                key={exo.id}
                type="button"
                className="perso-check"
                aria-pressed={checked}
                onClick={() => toggle(exo.id)}
              >
                <span className="perso-box" aria-hidden="true">
                  {checked ? <Check className="size-3.5 stroke-[3]" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={checked ? "block text-sm font-medium text-amber-100/75 line-through decoration-amber-300/50" : "block text-sm font-medium text-white"}>
                    {exo.name}
                  </span>
                  {exo.detail ? <span className="block text-xs text-amber-100/60">{exo.detail}</span> : null}
                </span>
                {beforeJan ? <JanBadge /> : null}
              </button>
            );
          })}
        </div>
      )}

      <div className="my-3.5 border-t border-amber-200/10" />

      <div className="grid gap-2">
        <button
          type="button"
          className="perso-check"
          aria-pressed={done.has(ROUTINE_STRETCH_ID)}
          onClick={() => toggle(ROUTINE_STRETCH_ID)}
        >
          <span className="perso-box" aria-hidden="true">
            {done.has(ROUTINE_STRETCH_ID) ? <Check className="size-3.5 stroke-[3]" /> : null}
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={
                done.has(ROUTINE_STRETCH_ID)
                  ? "block text-sm font-medium text-amber-100/75 line-through decoration-amber-300/50"
                  : "block text-sm font-medium text-white"
              }
            >
              Étirements
            </span>
            <span className="block text-xs text-amber-100/60">5–10 min · mobilité & récupération</span>
          </span>
        </button>

        <button
          type="button"
          className="perso-check"
          aria-pressed={done.has(ROUTINE_PROTEIN_ID)}
          onClick={() => toggle(ROUTINE_PROTEIN_ID)}
        >
          <span className="perso-box" aria-hidden="true">
            {done.has(ROUTINE_PROTEIN_ID) ? <Check className="size-3.5 stroke-[3]" /> : null}
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={
                done.has(ROUTINE_PROTEIN_ID)
                  ? "block text-sm font-medium text-amber-100/75 line-through decoration-amber-300/50"
                  : "block text-sm font-medium text-white"
              }
            >
              Protéines
            </span>
            <span className="block text-xs text-amber-100/60">Apport quotidien</span>
          </span>
          {beforeJan ? <JanBadge /> : null}
        </button>
      </div>
    </Glass>
  );
}

function CareCard() {
  const app = useFinance();
  const perso = app.state.perso;
  const today = app.today;

  const shave = careStatus(perso, "shave", today);
  const carIn = careStatus(perso, "car-interior", today);
  const carOut = careStatus(perso, "car-exterior", today);

  function flip(kind: PersoCareKind, labels: { done: string; undone: string }) {
    const wasDone = careStatus(app.state.perso, kind, today).doneNow;
    app.update(
      (state) => ({
        ...state,
        perso: toggleCare(state.perso, kind, today, nowStamp()),
      }),
      wasDone ? labels.undone : labels.done,
    );
  }

  return (
    <Glass kicker="Entretien" title="Semaine & Mois">
      <div className="grid gap-3">
        <button
          type="button"
          className="perso-tile"
          aria-pressed={shave.doneNow}
          onClick={() => flip("shave", { done: "Rasage noté", undone: "Rasage annulé" })}
        >
          <div className="flex w-full items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-grid size-9 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-amber-300">
                <Scissors className="size-4.5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">Rasage</p>
                <p className="text-xs text-amber-100/60">
                  1× / semaine · {shave.lastDate ? "Dernier : " + formatShortDate(shave.lastDate) : "Pas encore noté"}
                </p>
              </div>
            </div>
            <span
              className={
                shave.doneNow
                  ? "inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-400/18 px-2.5 py-1 text-xs font-semibold text-emerald-200"
                  : "shrink-0 rounded-full border border-amber-300/30 bg-amber-400/15 px-2.5 py-1 text-xs font-semibold text-amber-200"
              }
            >
              {shave.doneNow ? (
                <>
                  <Check className="size-3.5 stroke-[2.5]" /> Fait cette semaine
                </>
              ) : (
                "À faire"
              )}
            </span>
          </div>
        </button>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200/75">
            <Car className="size-3.5" />
            Voiture · nettoyage mensuel
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              className="perso-tile"
              aria-pressed={carIn.doneNow}
              onClick={() => flip("car-interior", { done: "Intérieur voiture noté", undone: "Intérieur voiture annulé" })}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-grid size-8 place-items-center rounded-xl bg-amber-400/15 text-amber-300">
                  <Sparkles className="size-4" />
                </span>
                <span
                  className={
                    carIn.doneNow
                      ? "inline-flex items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-400/18 px-2 py-0.5 text-[11px] font-semibold text-emerald-200"
                      : "rounded-full border border-amber-300/30 bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200"
                  }
                >
                  {carIn.doneNow ? (
                    <>
                      <Check className="size-3 stroke-[2.5]" /> Fait
                    </>
                  ) : (
                    "À faire"
                  )}
                </span>
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Intérieur</p>
                <p className="mt-0.5 text-xs text-amber-100/60">
                  {carIn.lastDate ? "Dernier : " + formatShortDate(carIn.lastDate) : "À faire ce mois-ci"}
                </p>
              </div>
            </button>

            <button
              type="button"
              className="perso-tile"
              aria-pressed={carOut.doneNow}
              onClick={() => flip("car-exterior", { done: "Extérieur voiture noté", undone: "Extérieur voiture annulé" })}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-grid size-8 place-items-center rounded-xl bg-amber-400/15 text-amber-300">
                  <Droplets className="size-4" />
                </span>
                <span
                  className={
                    carOut.doneNow
                      ? "inline-flex items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-400/18 px-2 py-0.5 text-[11px] font-semibold text-emerald-200"
                      : "rounded-full border border-amber-300/30 bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200"
                  }
                >
                  {carOut.doneNow ? (
                    <>
                      <Check className="size-3 stroke-[2.5]" /> Fait
                    </>
                  ) : (
                    "À faire"
                  )}
                </span>
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Extérieur</p>
                <p className="mt-0.5 text-xs text-amber-100/60">
                  {carOut.lastDate ? "Dernier : " + formatShortDate(carOut.lastDate) : "À faire ce mois-ci"}
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </Glass>
  );
}

function smoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return "M" + coords[0].x.toFixed(1) + "," + coords[0].y.toFixed(1);
  let d = "M" + coords[0].x.toFixed(1) + "," + coords[0].y.toFixed(1);
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d +=
      " C" +
      cp1x.toFixed(1) +
      "," +
      cp1y.toFixed(1) +
      " " +
      cp2x.toFixed(1) +
      "," +
      cp2y.toFixed(1) +
      " " +
      p2.x.toFixed(1) +
      "," +
      p2.y.toFixed(1);
  }
  return d;
}

function WeightChart({ entries, target }: { entries: WeightEntry[]; target: number | null }) {
  if (entries.length === 0) {
    return (
      <div className="glass-soft my-3 flex items-center justify-center px-4 py-6 text-center">
        <p className="text-xs text-amber-100/55">Ajoute tes pesées pour voir ta courbe de prise de masse.</p>
      </div>
    );
  }

  const width = 340;
  const height = 152;
  const padL = 38;
  const padR = 14;
  const padT = 18;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allVals = entries.map((item) => item.kg);
  if (target != null) allVals.push(target);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const span = Math.max(1.5, rawMax - rawMin);
  const minY = Math.floor((rawMin - span * 0.2) * 2) / 2;
  const maxY = Math.ceil((rawMax + span * 0.2) * 2) / 2;
  const rangeY = Math.max(1, maxY - minY);

  const yOf = (kg: number) => padT + (1 - (kg - minY) / rangeY) * plotH;
  const xOf = (index: number) =>
    entries.length === 1 ? padL + plotW / 2 : padL + (index / (entries.length - 1)) * plotW;

  const coords = entries.map((item, index) => ({ x: xOf(index), y: yOf(item.kg), entry: item }));
  const line = smoothPath(coords);
  const bottomY = padT + plotH;
  const area =
    coords.length >= 2
      ? line +
        " L" +
        coords[coords.length - 1].x.toFixed(1) +
        "," +
        bottomY.toFixed(1) +
        " L" +
        coords[0].x.toFixed(1) +
        "," +
        bottomY.toFixed(1) +
        " Z"
      : "";

  const ticks = [minY, minY + rangeY / 2, maxY];

  return (
    <div className="my-3">
      <svg viewBox={"0 0 " + width + " " + height} className="w-full" role="img" aria-label="Courbe d'évolution du poids">
        <defs>
          <linearGradient id="weight-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="weight-stroke" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#fde68a" />
          </linearGradient>
        </defs>

        {ticks.map((tick, idx) => {
          const y = yOf(tick);
          return (
            <g key={idx}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="rgba(253, 230, 138, 0.1)" strokeDasharray="3 4" />
              <text x={padL - 6} y={y + 3} textAnchor="end" className="chart-label">
                {tick % 1 === 0 ? tick.toFixed(0) : tick.toFixed(1)}
              </text>
            </g>
          );
        })}

        {target != null ? (
          <g>
            <line
              x1={padL}
              x2={width - padR}
              y1={yOf(target)}
              y2={yOf(target)}
              stroke="rgba(252, 211, 77, 0.55)"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text x={width - padR} y={yOf(target) - 5} textAnchor="end" fill="#fde68a" fontSize="9.5" fontWeight="600">
              Objectif {formatKg(target)}
            </text>
          </g>
        ) : null}

        {area ? <path d={area} fill="url(#weight-area)" /> : null}
        {coords.length >= 2 ? (
          <path d={line} fill="none" stroke="url(#weight-stroke)" strokeWidth="2.6" strokeLinecap="round" className="chart-line" />
        ) : null}

        {coords.map((pt, idx) => {
          const isLast = idx === coords.length - 1;
          return (
            <g key={pt.entry.id}>
              {isLast ? <circle cx={pt.x} cy={pt.y} r="7" fill="rgba(251, 191, 36, 0.25)" /> : null}
              <circle cx={pt.x} cy={pt.y} r={isLast ? "4" : "3"} fill={isLast ? "#fde68a" : "#f59e0b"} stroke="#1c1004" strokeWidth="1.2" />
              {coords.length === 1 ? (
                <text x={pt.x} y={pt.y - 11} textAnchor="middle" fill="#fef3c7" fontSize="11" fontWeight="700">
                  {formatKg(pt.entry.kg)}
                </text>
              ) : null}
            </g>
          );
        })}

        {coords.length === 1 ? (
          <text x={coords[0].x} y={height - 5} textAnchor="middle" className="chart-label">
            {formatShortDate(coords[0].entry.date)}
          </text>
        ) : (
          <>
            <text x={padL} y={height - 5} textAnchor="start" className="chart-label">
              {formatShortDate(coords[0].entry.date)}
            </text>
            <text x={width - padR} y={height - 5} textAnchor="end" className="chart-label">
              {formatShortDate(coords[coords.length - 1].entry.date)}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

function WeightCard() {
  const app = useFinance();
  const perso = app.state.perso;
  const entries = sortedWeights(perso);
  const latest = entries.at(-1) ?? null;
  const first = entries[0] ?? null;
  const delta = latest && first && entries.length >= 2 ? Math.round((latest.kg - first.kg) * 10) / 10 : null;

  const [kgInput, setKgInput] = useState("");
  const [dateInput, setDateInput] = useState(app.today);
  const [error, setError] = useState<string | null>(null);
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState(perso.targetWeight != null ? String(perso.targetWeight).replace(".", ",") : "");
  const [showAll, setShowAll] = useState(false);

  function submitWeight(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseWeight(kgInput);
    if (parsed == null) {
      setError("Indique un poids valide (entre 25 et 250 kg).");
      return;
    }
    setError(null);
    app.update(
      (state) => ({
        ...state,
        perso: addWeight(state.perso, dateInput || app.today, parsed, nowStamp()),
      }),
      "Pesée enregistrée (" + formatKg(parsed) + ")",
    );
    setKgInput("");
    setDateInput(app.today);
  }

  function submitTarget(event: React.FormEvent) {
    event.preventDefault();
    if (!targetInput.trim()) {
      app.update(
        (state) => ({ ...state, perso: setTargetWeight(state.perso, null, nowStamp()) }),
        "Objectif retiré",
      );
      setEditingTarget(false);
      return;
    }
    const parsed = parseWeight(targetInput);
    if (parsed == null) return;
    app.update(
      (state) => ({ ...state, perso: setTargetWeight(state.perso, parsed, nowStamp()) }),
      "Objectif fixé à " + formatKg(parsed),
    );
    setEditingTarget(false);
  }

  const recentDesc = [...entries].reverse();
  const visible = showAll ? recentDesc : recentDesc.slice(0, 5);

  return (
    <Glass
      kicker="Prise de masse"
      title="Suivi poids"
      action={
        !editingTarget ? (
          <button
            type="button"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300/25 bg-amber-400/12 px-2.5 py-1 text-xs font-medium text-amber-200 transition hover:bg-amber-400/20"
            onClick={() => {
              setTargetInput(perso.targetWeight != null ? String(perso.targetWeight).replace(".", ",") : "");
              setEditingTarget(true);
            }}
          >
            <Target className="size-3.5" />
            {perso.targetWeight != null ? "Obj. " + formatKg(perso.targetWeight) : "+ Objectif"}
          </button>
        ) : null
      }
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <p className="text-3xl font-extrabold tabular-nums text-amber-100">
            {latest ? formatKg(latest.kg) : "— kg"}
          </p>
          {delta != null ? (
            <span
              className={
                delta >= 0
                  ? "rounded-full bg-emerald-400/15 px-2 py-0.5 text-xs font-semibold tabular-nums text-emerald-200"
                  : "rounded-full bg-rose-400/15 px-2 py-0.5 text-xs font-semibold tabular-nums text-rose-200"
              }
            >
              {delta > 0 ? "+" : ""}
              {new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(delta)} kg
            </span>
          ) : null}
        </div>
        <p className="text-xs text-amber-100/55">
          {latest ? "Dernière pesée le " + formatShortDate(latest.date) : "Saisis ton poids de départ"}
        </p>
      </div>

      {editingTarget ? (
        <form onSubmit={submitTarget} className="glass-soft mt-3 flex flex-wrap items-center gap-2 p-2.5">
          <input
            type="text"
            inputMode="decimal"
            className="glass-input min-w-28 flex-1"
            placeholder="Objectif en kg (ex. 75)"
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            aria-label="Objectif de poids en kg"
          />
          <button type="submit" className="add-btn">
            Valider
          </button>
          <button type="button" className="ghost-btn" onClick={() => setEditingTarget(false)}>
            Annuler
          </button>
        </form>
      ) : null}

      <WeightChart entries={entries} target={perso.targetWeight} />

      <form onSubmit={submitWeight} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_10rem_auto]">
        <input
          type="text"
          inputMode="decimal"
          className="glass-input"
          placeholder="Poids (ex. 68,5)"
          value={kgInput}
          onChange={(e) => {
            setKgInput(e.target.value);
            if (error) setError(null);
          }}
          aria-label="Poids en kilogrammes"
        />
        <input
          type="date"
          className="glass-input"
          value={dateInput}
          max={app.today}
          onChange={(e) => setDateInput(e.target.value)}
          aria-label="Date de la pesée"
        />
        <button type="submit" className="add-btn col-span-2 sm:col-span-1">
          <Scale className="size-4" />
          Ajouter
        </button>
      </form>
      {error ? <p className="mt-2 text-xs text-rose-300">{error}</p> : null}

      {recentDesc.length > 0 ? (
        <div className="mt-4">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200/65">Dernières pesées</p>
          <div className="divide-y divide-amber-200/10">
            {visible.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-sm text-amber-100/75">{formatShortDate(item.date)}</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tabular-nums text-white">{formatKg(item.kg)}</span>
                  <button
                    type="button"
                    className="icon-btn size-8 text-amber-100/50 hover:text-rose-300"
                    aria-label={"Supprimer la pesée du " + formatShortDate(item.date)}
                    onClick={() =>
                      app.update(
                        (state) => ({ ...state, perso: deleteWeight(state.perso, item.id, nowStamp()) }),
                        "Pesée supprimée",
                      )
                    }
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          {recentDesc.length > 5 ? (
            <button type="button" className="link-btn mt-2 text-xs" onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Afficher moins" : "Voir toutes les pesées (" + recentDesc.length + ")"}
            </button>
          ) : null}
        </div>
      ) : (
        <Empty>Une pesée par semaine suffit pour suivre ta prise de masse sereinement.</Empty>
      )}
    </Glass>
  );
}

export function PersoView() {
  return (
    <div className="grid gap-4">
      <RoutineCard />
      <CareCard />
      <WeightCard />
    </div>
  );
}
