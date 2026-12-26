"use client";

import { useState } from "react";
import { Car, Check, Droplets, Pencil, Scissors, Sparkles, Target, Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { formatLongDate, formatShortDate, nowStamp } from "@/lib/dates";
import {
  ROUTINE_PROTEIN_BAR_ID,
  ROUTINE_PROTEIN_ID,
  activeHabits,
  addHabit,
  addWeight,
  careStatus,
  deleteHabit,
  deleteWeight,
  formatKg,
  getDayDoneSet,
  isBeforeSportStart,
  parseWeight,
  ringProgress,
  setTargetWeight,
  sortedWeights,
  toggleCare,
  toggleDayItem,
  updateExercises,
  updateHabit,
} from "@/lib/perso";
import type { PersoCareKind, WeightEntry } from "@/lib/types";

function shortLongDate(iso: string): string {
  const raw = formatLongDate(iso);
  return raw.replace(/ \d{4}$/, "");
}

function ProgressRing({ done, total }: { done: number; total: number }) {
  const size = 128;
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
  const offset = circumference * (1 - ratio);

  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 overflow-visible"
        role="img"
        aria-label={`${done} sur ${total} réalisés aujourd'hui`}
      >
        <defs>
          <linearGradient id="perso-ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="55%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
          <filter id="perso-ring-glow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(251, 191, 36, 0.12)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#perso-ring-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          filter={done > 0 ? "url(#perso-ring-glow)" : undefined}
          style={{ transition: "stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-extrabold tracking-tight tabular-nums text-[#fef9ee]">
          {done}
          <span className="text-lg font-semibold text-amber-200/45">/{total}</span>
        </span>
        <span className="mt-0.5 text-[10px] font-medium uppercase tracking-widest text-amber-200/55">
          {done === total && total > 0 ? "complet" : "aujourd'hui"}
        </span>
      </div>
    </div>
  );
}

function Row({ checked, title, detail, onClick }: { checked: boolean; title: string; detail?: string; onClick: () => void }) {
  return (
    <button type="button" className="perso-row" aria-pressed={checked} onClick={onClick}>
      <span className="perso-circle" aria-hidden="true">
        {checked ? <Check className="size-3.5 stroke-[3]" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className={checked ? "block text-sm font-medium text-amber-100/50 line-through" : "block text-sm font-medium text-[#fef9ee]"}>
          {title}
        </span>
        {detail ? <span className="block text-xs text-amber-200/50">{detail}</span> : null}
      </span>
    </button>
  );
}

function SectionHead({ title, badge, onEdit }: { title: string; badge?: string; onEdit?: () => void }) {
  return (
    <div className="mb-1 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <p className="kicker">{title}</p>
        {badge ? (
          <span className="rounded-full bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium text-amber-200/75">{badge}</span>
        ) : null}
      </div>
      {onEdit ? (
        <button type="button" className="link-btn inline-flex items-center gap-1 text-xs" onClick={onEdit}>
          <Pencil className="size-3" />
          Modifier
        </button>
      ) : null}
    </div>
  );
}

function RoutineSection() {
  const app = useFinance();
  const perso = app.state.perso;
  const today = app.today;
  const beforeJan = isBeforeSportStart(today);
  const done = getDayDoneSet(perso, today);
  const habits = activeHabits(perso);
  const ring = ringProgress(perso, today);

  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState(() =>
    perso.exercises.map((item) => ({ id: item.id, name: item.name, detail: item.detail })),
  );
  const [editingHabits, setEditingHabits] = useState(false);
  const [habitDrafts, setHabitDrafts] = useState<{ id: string; name: string; detail: string }[]>([]);
  const [newName, setNewName] = useState("");
  const [newDetail, setNewDetail] = useState("");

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
    app.update((state) => ({ ...state, perso: updateExercises(state.perso, drafts, nowStamp()) }), "Exercices mis à jour");
    setEditing(false);
  }

  function startHabits() {
    setHabitDrafts(habits.map((item) => ({ id: item.id, name: item.name, detail: item.detail })));
    setNewName("");
    setNewDetail("");
    setEditingHabits(true);
  }

  function saveHabits(event: React.FormEvent) {
    event.preventDefault();
    app.update((state) => {
      const now = nowStamp();
      let next = state.perso;
      for (const d of habitDrafts) next = updateHabit(next, d.id, d.name, d.detail, now);
      if (newName.trim()) next = addHabit(next, newName, newDetail, now);
      return { ...state, perso: next };
    }, "Habitudes mises à jour");
    setEditingHabits(false);
  }

  function removeHabit(id: string) {
    app.update((state) => ({ ...state, perso: deleteHabit(state.perso, id, nowStamp()) }), "Habitude supprimée");
    setHabitDrafts((list) => list.filter((item) => item.id !== id));
  }

  return (
    <>
      <section className="flex flex-col items-center pt-1 text-center">
        <ProgressRing done={ring.done} total={ring.total} />
        <p className="mt-3 text-base font-semibold tracking-tight text-[#fef9ee]">{shortLongDate(today)}</p>
      </section>

      <section>
        <SectionHead title="Santé du jour" onEdit={editingHabits ? undefined : startHabits} />
        {editingHabits ? (
          <form onSubmit={saveHabits} className="mt-2 grid gap-2.5">
            {habitDrafts.map((draft) => (
              <div key={draft.id} className="glass-soft grid gap-2 p-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    className="glass-input flex-1"
                    value={draft.name}
                    placeholder="Habitude"
                    onChange={(e) => setHabitDrafts((list) => list.map((item) => (item.id === draft.id ? { ...item, name: e.target.value } : item)))}
                  />
                  <button
                    type="button"
                    className="icon-btn size-8 text-amber-100/45 hover:text-rose-300"
                    aria-label={"Supprimer " + draft.name}
                    onClick={() => removeHabit(draft.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  className="glass-input"
                  value={draft.detail}
                  placeholder="Détail (optionnel)"
                  onChange={(e) => setHabitDrafts((list) => list.map((item) => (item.id === draft.id ? { ...item, detail: e.target.value } : item)))}
                />
              </div>
            ))}
            <div className="glass-soft grid gap-2 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/65">Nouvelle habitude</p>
              <input type="text" className="glass-input" value={newName} placeholder="Ex. Pas de soda" onChange={(e) => setNewName(e.target.value)} />
              <input type="text" className="glass-input" value={newDetail} placeholder="Détail (optionnel)" onChange={(e) => setNewDetail(e.target.value)} />
            </div>
            <div className="flex gap-2 pt-1">
              <button type="submit" className="add-btn">Enregistrer</button>
              <button type="button" className="ghost-btn" onClick={() => setEditingHabits(false)}>Annuler</button>
            </div>
          </form>
        ) : (
          <div className="hairline-list">
            {habits.map((h) => (
              <Row key={h.id} checked={done.has(h.id)} title={h.name} detail={h.detail} onClick={() => toggle(h.id)} />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionHead title="Sport & masse" badge={beforeJan ? "Dès janvier" : undefined} onEdit={editing ? undefined : startEdit} />
        {editing ? (
          <form onSubmit={saveEdit} className="mt-2 grid gap-2.5">
            {drafts.map((draft, index) => (
              <div key={draft.id} className="glass-soft grid gap-2 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/65">Exercice {index + 1}</p>
                <input
                  type="text"
                  className="glass-input"
                  value={draft.name}
                  placeholder="Nom de l'exercice"
                  onChange={(e) => setDrafts((list) => list.map((item) => (item.id === draft.id ? { ...item, name: e.target.value } : item)))}
                />
                <input
                  type="text"
                  className="glass-input"
                  value={draft.detail}
                  placeholder="Séries / répétitions (ex. 3 × 12)"
                  onChange={(e) => setDrafts((list) => list.map((item) => (item.id === draft.id ? { ...item, detail: e.target.value } : item)))}
                />
              </div>
            ))}
            <div className="flex gap-2 pt-1">
              <button type="submit" className="add-btn">Enregistrer</button>
              <button type="button" className="ghost-btn" onClick={() => setEditing(false)}>Annuler</button>
            </div>
          </form>
        ) : (
          <div className="hairline-list">
            {perso.exercises.map((exo) => (
              <Row key={exo.id} checked={done.has(exo.id)} title={exo.name} detail={exo.detail} onClick={() => toggle(exo.id)} />
            ))}
            <Row checked={done.has(ROUTINE_PROTEIN_ID)} title="Protéines" detail="Apport quotidien" onClick={() => toggle(ROUTINE_PROTEIN_ID)} />
            <Row checked={done.has(ROUTINE_PROTEIN_BAR_ID)} title="Barre protéinée" detail="1 par jour" onClick={() => toggle(ROUTINE_PROTEIN_BAR_ID)} />
          </div>
        )}
      </section>
    </>
  );
}

function CareSection() {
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

  const rows = [
    {
      kind: "shave" as PersoCareKind,
      icon: Scissors,
      title: "Rasage",
      freq: "1× par semaine",
      status: shave,
      toast: { done: "Rasage noté", undone: "Rasage annulé" },
    },
    {
      kind: "car-interior" as PersoCareKind,
      icon: Sparkles,
      title: "Voiture · Intérieur",
      freq: "Chaque mois",
      status: carIn,
      toast: { done: "Intérieur voiture noté", undone: "Intérieur voiture annulé" },
    },
    {
      kind: "car-exterior" as PersoCareKind,
      icon: Droplets,
      title: "Voiture · Extérieur",
      freq: "Chaque mois",
      status: carOut,
      toast: { done: "Extérieur voiture noté", undone: "Extérieur voiture annulé" },
    },
  ];

  return (
    <section>
      <p className="kicker mb-1">Entretien</p>
      <div className="hairline-list">
        {rows.map((item) => {
          const Icon = item.icon;
          const doneNow = item.status.doneNow;
          return (
            <button
              key={item.kind}
              type="button"
              className="perso-row"
              aria-pressed={doneNow}
              onClick={() => flip(item.kind, item.toast)}
            >
              <span className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-amber-400/10 text-amber-300">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-[#fef9ee]">{item.title}</span>
                <span className="block text-xs text-amber-200/50">
                  {item.kind === "shave"
                    ? item.status.lastDate
                      ? `${item.freq} · Dernier : ${formatShortDate(item.status.lastDate)}`
                      : item.freq
                    : item.status.lastDate
                      ? `Dernier : ${formatShortDate(item.status.lastDate)}`
                      : item.freq}
                </span>
              </span>
              <span
                className={
                  doneNow
                    ? "inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-xs font-semibold text-amber-200"
                    : "shrink-0 rounded-full bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-amber-100/55"
                }
              >
                {doneNow ? (
                  <>
                    <Check className="size-3 stroke-[2.6]" /> Fait
                  </>
                ) : (
                  "À faire"
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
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
  if (entries.length === 0) return null;

  const width = 340;
  const height = 148;
  const padL = 36;
  const padR = 14;
  const padT = 18;
  const padB = 22;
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
    <div className="surface-soft my-3 p-3">
      <svg viewBox={"0 0 " + width + " " + height} className="w-full" role="img" aria-label="Courbe d'évolution du poids">
        <defs>
          <linearGradient id="weight-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="weight-stroke" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#fde68a" />
          </linearGradient>
          <filter id="weight-glow" x="-15%" y="-25%" width="130%" height="150%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {ticks.map((tick, idx) => {
          const y = yOf(tick);
          return (
            <g key={idx}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="rgba(253, 230, 138, 0.08)" strokeDasharray="3 4" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fill="rgba(253, 230, 138, 0.55)" fontSize="9.5">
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
              stroke="rgba(252, 211, 77, 0.5)"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text x={width - padR} y={yOf(target) - 5} textAnchor="end" fill="#fde68a" fontSize="9.5" fontWeight="600">
              Obj. {formatKg(target)}
            </text>
          </g>
        ) : null}

        {area ? <path d={area} fill="url(#weight-area)" /> : null}
        {coords.length >= 2 ? (
          <path d={line} fill="none" stroke="url(#weight-stroke)" strokeWidth="2.6" strokeLinecap="round" filter="url(#weight-glow)" className="chart-line" />
        ) : null}

        {coords.map((pt, idx) => {
          const isLast = idx === coords.length - 1;
          return (
            <g key={pt.entry.id}>
              {isLast ? <circle cx={pt.x} cy={pt.y} r="7" fill="rgba(251, 191, 36, 0.25)" /> : null}
              <circle cx={pt.x} cy={pt.y} r={isLast ? "4" : "2.8"} fill={isLast ? "#fde68a" : "#f59e0b"} stroke="#090705" strokeWidth="1.3" />
              {coords.length === 1 ? (
                <text x={pt.x} y={pt.y - 11} textAnchor="middle" fill="#fef3c7" fontSize="11" fontWeight="700">
                  {formatKg(pt.entry.kg)}
                </text>
              ) : null}
            </g>
          );
        })}

        {coords.length === 1 ? (
          <text x={coords[0].x} y={height - 4} textAnchor="middle" fill="rgba(253, 230, 138, 0.55)" fontSize="9.5">
            {formatShortDate(coords[0].entry.date)}
          </text>
        ) : (
          <>
            <text x={padL} y={height - 4} textAnchor="start" fill="rgba(253, 230, 138, 0.55)" fontSize="9.5">
              {formatShortDate(coords[0].entry.date)}
            </text>
            <text x={width - padR} y={height - 4} textAnchor="end" fill="rgba(253, 230, 138, 0.55)" fontSize="9.5">
              {formatShortDate(coords[coords.length - 1].entry.date)}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

function WeightSection() {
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
      setError("Poids invalide (25 à 250 kg).");
      return;
    }
    setError(null);
    app.update(
      (state) => ({
        ...state,
        perso: addWeight(state.perso, dateInput || app.today, parsed, nowStamp()),
      }),
      "Pesée ajoutée (" + formatKg(parsed) + ")",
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
    <section>
      <div className="flex items-center justify-between gap-2">
        <p className="kicker">Suivi poids</p>
        {!editingTarget ? (
          <button
            type="button"
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-medium text-amber-200 transition hover:bg-amber-400/18"
            onClick={() => {
              setTargetInput(perso.targetWeight != null ? String(perso.targetWeight).replace(".", ",") : "");
              setEditingTarget(true);
            }}
          >
            <Target className="size-3" />
            {perso.targetWeight != null ? "Obj. " + formatKg(perso.targetWeight) : "Objectif"}
          </button>
        ) : null}
      </div>

      <div className="mt-1.5 flex items-baseline gap-2.5">
        <p className="text-3xl font-extrabold tracking-tight tabular-nums text-[#fef9ee]">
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

      {editingTarget ? (
        <form onSubmit={submitTarget} className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="text"
            inputMode="decimal"
            className="glass-input min-w-28 flex-1"
            placeholder="Objectif kg (ex. 75)"
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            aria-label="Objectif de poids en kg"
          />
          <button type="submit" className="add-btn">
            OK
          </button>
          <button type="button" className="ghost-btn" onClick={() => setEditingTarget(false)}>
            Annuler
          </button>
        </form>
      ) : null}

      <WeightChart entries={entries} target={perso.targetWeight} />

      {/* Saisie compacte sur une seule ligne */}
      <form onSubmit={submitWeight} className="mt-3 flex items-center gap-2">
        <input
          type="text"
          inputMode="decimal"
          className="glass-input min-w-0 flex-1"
          placeholder="Poids (kg)"
          value={kgInput}
          onChange={(e) => {
            setKgInput(e.target.value);
            if (error) setError(null);
          }}
          aria-label="Poids en kilogrammes"
        />
        <input
          type="date"
          className="glass-input w-[8.5rem] shrink-0 px-2.5 text-xs"
          value={dateInput}
          max={app.today}
          onChange={(e) => setDateInput(e.target.value)}
          aria-label="Date de la pesée"
        />
        <button type="submit" className="add-btn shrink-0 px-4">
          Ajouter
        </button>
      </form>
      {error ? <p className="mt-1.5 text-xs text-rose-300">{error}</p> : null}

      {recentDesc.length > 0 ? (
        <div className="mt-4">
          <div className="hairline-list">
            {visible.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-sm text-amber-100/70">{formatShortDate(item.date)}</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tabular-nums text-[#fef9ee]">{formatKg(item.kg)}</span>
                  <button
                    type="button"
                    className="icon-btn size-8 text-amber-100/45 hover:text-rose-300"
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
              {showAll ? "Afficher moins" : "Tout voir (" + recentDesc.length + ")"}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function PersoView() {
  return (
    <div className="grid gap-8">
      <RoutineSection />
      <CareSection />
      <WeightSection />
    </div>
  );
}
