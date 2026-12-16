"use client";

import { useState } from "react";
import { CalendarClock, Pencil, Plus, ShieldCheck, Sparkles, Target, TreePalm, Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { Bar, Empty, Field, Glass, Segmented, Stat, colorAt, euro, parseEuro } from "@/components/kit";
import { formatShortDate, monthOf, nowStamp, uid } from "@/lib/dates";
import { allProjects, alive, emergencySuggestion, softDeleteById, totalSetAside, upsertById, type ProjectProgress } from "@/lib/finance";
import type { Project, ProjectKind } from "@/lib/types";

const KIND_ICON = { vacances: TreePalm, urgence: ShieldCheck, autre: Target } as const;

export function ProjetsView() {
  const app = useFinance();
  const [creating, setCreating] = useState(false);
  const projects = allProjects(app.state, app.today);
  const totalTarget = projects.reduce((sum, item) => sum + (item.target ?? 0), 0);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Projets</h1>
        <button type="button" className="add-btn" onClick={() => setCreating(true)}>
          <Plus className="size-4" /> Nouveau projet
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Total mis de côté" value={euro(totalSetAside(app.state))} tone="save" />
        <Stat label="Objectifs cumulés" value={totalTarget > 0 ? euro(totalTarget, 0) : "—"} />
      </div>
      {creating ? (
        <Glass title="Nouveau projet">
          <ProjectForm initial={null} onDone={() => setCreating(false)} />
        </Glass>
      ) : null}
      {projects.length === 0 ? <Empty>Aucun projet.</Empty> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {projects.map((item, index) => (
          <ProjectCard key={item.project.id} item={item} color={colorAt(index)} />
        ))}
      </div>
    </>
  );
}

function ProjectCard({ item, color }: { item: ProjectProgress; color: string }) {
  const app = useFinance();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const { project } = item;
  const Icon = KIND_ICON[project.kind] ?? Target;
  const contributions = alive(app.state.contributions)
    .filter((entry) => entry.projectId === project.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const done = item.target != null && item.saved >= item.target;

  return (
    <section className="glass p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="cat-icon" style={{ color, background: `${color}22` }}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold">{project.name}</h2>
          <p className="text-xs text-white/55">
            {project.deadline ? `Pour le ${formatShortDate(project.deadline)}` : "Sans date limite"}
          </p>
        </div>
        <button type="button" className="icon-btn" aria-label={`Modifier ${project.name}`} onClick={() => setEditing((value) => !value)}>
          <Pencil />
        </button>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-2">
        <p className="text-2xl font-semibold tabular-nums">{euro(item.saved, 0)}</p>
        <p className="text-sm text-white/65 tabular-nums">
          {item.target != null ? `sur ${euro(item.target, 0)} · ${Math.round(item.ratio * 100)} %` : "objectif à fixer"}
        </p>
      </div>
      <div className="mt-2">
        <Bar value={item.saved} max={item.target ?? 0} color={color} label={project.name} />
      </div>
      {item.suggested && item.target != null ? (
        <p className="mt-2 text-xs text-white/55">Objectif conseillé : 3 mois de charges fixes. Tu peux le changer.</p>
      ) : null}
      {done ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-emerald-300">
          <Sparkles className="size-4" /> Objectif atteint, bravo !
        </p>
      ) : item.monthlyNeed != null ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-cyan-200">
          <CalendarClock className="size-4" /> Il faut mettre {euro(item.monthlyNeed, 0)} par mois
          {item.monthsLeft ? ` pendant ${item.monthsLeft} mois` : ""}
        </p>
      ) : item.overdue ? (
        <p className="mt-3 text-sm text-amber-200">La date est passée : il reste {euro(item.remaining ?? 0, 0)} à mettre.</p>
      ) : item.target == null ? (
        <p className="mt-3 text-sm text-white/60">Fixe un montant pour suivre ta progression.</p>
      ) : null}

      {editing ? (
        <div className="mt-4">
          <ProjectForm initial={project} suggestion={item.suggested ? item.target : null} onDone={() => setEditing(false)} />
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="add-btn" onClick={() => setAdding((value) => !value)}>
          <Plus className="size-4" /> Mettre de côté
        </button>
        {contributions.length > 0 ? (
          <button type="button" className="ghost-btn" onClick={() => setShowHistory((value) => !value)}>
            {showHistory ? "Masquer" : `Historique (${contributions.length})`}
          </button>
        ) : null}
      </div>
      {adding ? <ContributionForm projectId={project.id} onDone={() => setAdding(false)} /> : null}
      {showHistory ? (
        <ul className="mt-3 grid gap-1">
          {contributions.map((entry) => (
            <li key={entry.id} className="row">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{entry.note || (entry.amount < 0 ? "Retrait" : "Versement")}</p>
                <p className="text-xs text-white/55">{formatShortDate(entry.date)}</p>
              </div>
              <span className={`text-sm font-medium tabular-nums ${entry.amount < 0 ? "text-rose-300" : "text-cyan-200"}`}>
                {entry.amount < 0 ? "−" : "+"}
                {euro(Math.abs(entry.amount))}
              </span>
              <button
                type="button"
                className="icon-btn"
                aria-label="Supprimer ce mouvement"
                onClick={() => app.update((state) => ({ ...state, contributions: softDeleteById(state.contributions, entry.id, nowStamp()) }), "Mouvement supprimé")}
              >
                <Trash2 />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function ContributionForm({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const app = useFinance();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(app.today);
  const [note, setNote] = useState("");
  const [direction, setDirection] = useState<"in" | "out">("in");
  const [error, setError] = useState("");

  return (
    <form
      className="glass-soft mt-3 grid gap-3 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        const value = parseEuro(amount);
        if (value == null || value <= 0) {
          setError("Montant invalide.");
          return;
        }
        const signed = direction === "in" ? value : -value;
        const now = nowStamp();
        app.update(
          (state) => ({
            ...state,
            contributions: upsertById(state.contributions, { id: uid(), projectId, date: date || app.today, amount: signed, note: note.trim(), updatedAt: now, deletedAt: null }),
          }),
          direction === "in" ? `+${euro(value)} mis de côté` : `${euro(value)} retirés`,
        );
        onDone();
      }}
    >
      <Segmented
        label="Sens"
        value={direction}
        onChange={setDirection}
        options={[
          { value: "in", label: "Ajouter" },
          { value: "out", label: "Retirer" },
        ]}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Montant (€)">
          <input autoFocus className="glass-input" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label="Date">
          <input className="glass-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label="Note" hint="Facultatif">
          <input className="glass-input" value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </div>
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <div className="flex gap-2">
        <button type="submit" className="add-btn">Enregistrer</button>
        <button type="button" className="ghost-btn" onClick={onDone}>Annuler</button>
      </div>
    </form>
  );
}

function ProjectForm({ initial, suggestion, onDone }: { initial: Project | null; suggestion?: number | null; onDone: () => void }) {
  const app = useFinance();
  const [name, setName] = useState(initial?.name ?? "");
  const [target, setTarget] = useState(initial?.target != null ? String(initial.target).replace(".", ",") : "");
  const [deadline, setDeadline] = useState(initial?.deadline ?? "");
  const [kind, setKind] = useState<ProjectKind>(initial?.kind ?? "autre");
  const [error, setError] = useState("");
  const emergency = emergencySuggestion(app.state, monthOf(app.today));

  function submit() {
    if (!name.trim()) {
      setError("Donne un nom au projet.");
      return;
    }
    const value = target.trim() ? parseEuro(target) : null;
    if (target.trim() && (value == null || value <= 0)) {
      setError("Montant cible invalide.");
      return;
    }
    const now = nowStamp();
    const maxSort = app.state.projects.reduce((max, item) => Math.max(max, item.sort), 0);
    const record: Project = {
      id: initial?.id ?? uid(),
      name: name.trim(),
      kind,
      target: value,
      deadline: deadline || null,
      createdOn: initial?.createdOn ?? app.today,
      sort: initial?.sort ?? maxSort + 10,
      updatedAt: now,
      deletedAt: null,
    };
    app.update((state) => ({ ...state, projects: upsertById(state.projects, record) }), initial ? "Projet modifié" : "Projet créé", record.name);
    onDone();
  }

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nom">
          <input className="glass-input" value={name} onChange={(event) => setName(event.target.value)} placeholder="Nouveau téléphone" />
        </Field>
        <Field label="Montant visé (€)" hint={suggestion ? `Conseillé : ${euro(suggestion, 0)}` : "Facultatif"}>
          <input className="glass-input" inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} />
        </Field>
        <Field label="Date limite" hint="Facultatif">
          <input className="glass-input" type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} />
        </Field>
        <div className="grid gap-1.5">
          <span className="text-xs text-white/60">Type</span>
          <Segmented
            label="Type de projet"
            value={kind}
            onChange={setKind}
            options={[
              { value: "vacances", label: "Vacances" },
              { value: "urgence", label: "Urgence" },
              { value: "autre", label: "Autre" },
            ]}
          />
        </div>
      </div>
      {kind === "urgence" && !target.trim() && emergency > 0 ? (
        <button type="button" className="link-btn text-left" onClick={() => setTarget(String(Math.round(emergency)))}>
          Utiliser 3 mois de charges fixes : {euro(emergency, 0)}
        </button>
      ) : null}
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="add-btn" onClick={submit}>Enregistrer</button>
        <button type="button" className="ghost-btn" onClick={onDone}>Annuler</button>
        {initial ? (
          <button
            type="button"
            className="ghost-btn text-rose-300"
            onClick={() => {
              if (!window.confirm(`Supprimer « ${initial.name} » ? Les sommes mises de côté ne compteront plus.`)) return;
              const now = nowStamp();
              app.update(
                (state) => ({
                  ...state,
                  projects: softDeleteById(state.projects, initial.id, now),
                  contributions: state.contributions.map((entry) => (entry.projectId === initial.id && !entry.deletedAt ? { ...entry, deletedAt: now, updatedAt: now } : entry)),
                }),
                "Projet supprimé",
              );
              onDone();
            }}
          >
            Supprimer
          </button>
        ) : null}
      </div>
    </div>
  );
}
