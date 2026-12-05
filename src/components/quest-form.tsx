"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/system-panel";
import { useGame } from "@/components/game-provider";
import { nowStamp, todayISO, uid } from "@/lib/dates";
import { MODULE_LABELS, STAT_LABELS, type Metric, type ModuleId, type Quest, type QuestKind, type StatKey, type Track } from "@/lib/types";

const MODULES = Object.keys(MODULE_LABELS) as ModuleId[];
const STATS = Object.keys(STAT_LABELS) as StatKey[];
const METRICS: { id: Metric; label: string }[] = [
  { id: "sport-days", label: "Jours de sport" },
  { id: "routine-days", label: "Jours de routine" },
  { id: "savings-eur", label: "Épargne (€)" },
  { id: "podcasts", label: "Podcasts écoutés" },
  { id: "books", label: "Livres terminés" },
];

export function QuestForm({
  open,
  onOpenChange,
  initial,
  preset,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: Quest | null;
  preset?: Partial<Quest>;
}) {
  const game = useGame();
  const source = initial ?? preset;
  const [title, setTitle] = useState(source?.title ?? "");
  const [description, setDescription] = useState(source?.description ?? "");
  const [module, setModule] = useState<ModuleId>(source?.module ?? "custom");
  const [kind, setKind] = useState<QuestKind>(source?.kind ?? "daily");
  const [track, setTrack] = useState<Track>(source?.track ?? "check");
  const [xp, setXp] = useState(String(source?.xp ?? 12));
  const [stat, setStat] = useState<StatKey | "">(source?.stat ?? "discipline");
  const [statGain, setStatGain] = useState(String(source?.statGain ?? 1));
  const [target, setTarget] = useState(source?.target != null ? String(source.target) : "");
  const [unit, setUnit] = useState(source?.unit ?? "");
  const [increment, setIncrement] = useState(String(source?.increment ?? 1));
  const [required, setRequired] = useState(source?.required ?? false);
  const [progressive, setProgressive] = useState(source?.progressive ?? false);
  const [metric, setMetric] = useState<Metric>(source?.metric ?? "sport-days");
  const [goal, setGoal] = useState(String(source?.goalTarget ?? 1));
  const [deadline, setDeadline] = useState(source?.deadline ?? "2027-12-31");
  const [error, setError] = useState("");

  function save() {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Donne un nom à la quête.");
      return;
    }
    const now = nowStamp();
    const quest: Quest = {
      id: initial?.id ?? uid(),
      module: kind === "main" ? "principale" : module,
      kind,
      track: kind === "main" ? "check" : track,
      title: cleanTitle,
      description: description.trim(),
      xp: Math.max(0, Number(xp) || 0),
      stat: stat || null,
      statGain: Math.max(0, Number(statGain) || 0),
      target: target === "" ? null : Math.max(0, Number(target) || 0),
      unit: unit.trim() || null,
      increment: Math.max(1, Number(increment) || 1),
      required: kind === "daily" && required,
      progressive: kind === "daily" && progressive,
      metric: kind === "main" ? metric : null,
      goalTarget: kind === "main" ? Math.max(1, Number(goal) || 1) : null,
      deadline: kind === "main" ? deadline : null,
      sort: initial?.sort ?? 100,
      archived: false,
      createdOn: initial?.createdOn ?? todayISO(),
      createdAt: initial?.createdAt ?? now,
      updatedAt: now,
      deletedAt: null,
    };
    game.saveQuest(quest);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{initial ? "Modifier la quête" : "Nouvelle quête"}</DialogTitle>
          <DialogDescription>
            Les quêtes obligatoires comptent pour la série et la zone de pénalité.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Field label="Titre">
            <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} />
          </Field>
          <Field label="Description">
            <Textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Type">
              <select className="sys-select w-full border px-2" value={kind} onChange={(event) => setKind(event.target.value as QuestKind)}>
                <option value="daily">Quotidienne</option>
                <option value="main">Principale</option>
              </select>
            </Field>
            {kind === "daily" ? (
              <Field label="Module">
                <select className="sys-select w-full border px-2" value={module} onChange={(event) => setModule(event.target.value as ModuleId)}>
                  {MODULES.filter((item) => item !== "principale").map((item) => (
                    <option key={item} value={item}>{MODULE_LABELS[item]}</option>
                  ))}
                </select>
              </Field>
            ) : (
              <Field label="Mesure">
                <select className="sys-select w-full border px-2" value={metric} onChange={(event) => setMetric(event.target.value as Metric)}>
                  {METRICS.map((item) => (
                    <option key={item.id} value={item.id}>{item.label}</option>
                  ))}
                </select>
              </Field>
            )}
          </div>
          {kind === "daily" ? (
            <Field label="Suivi">
              <select className="sys-select w-full border px-2" value={track} onChange={(event) => setTrack(event.target.value as Track)}>
                <option value="check">Case à cocher</option>
                <option value="reps">Répétitions ou durée</option>
                <option value="minutes">Minutes</option>
              </select>
            </Field>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Field label="XP">
              <Input inputMode="numeric" value={xp} onChange={(event) => setXp(event.target.value)} />
            </Field>
            <Field label="Gain de stat">
              <Input inputMode="numeric" value={statGain} onChange={(event) => setStatGain(event.target.value)} />
            </Field>
          </div>
          <Field label="Stat">
            <select className="sys-select w-full border px-2" value={stat} onChange={(event) => setStat(event.target.value as StatKey)}>
              {STATS.map((item) => (
                <option key={item} value={item}>{STAT_LABELS[item]}</option>
              ))}
            </select>
          </Field>
          {kind === "daily" && track !== "check" ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Objectif">
                <Input inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} />
              </Field>
              <Field label="Unité">
                <Input value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="répétitions" />
              </Field>
            </div>
          ) : null}
          {kind === "main" ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Objectif">
                <Input inputMode="decimal" value={goal} onChange={(event) => setGoal(event.target.value)} />
              </Field>
              <Field label="Échéance">
                <Input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} />
              </Field>
            </div>
          ) : null}
          {kind === "daily" ? (
            <div className="grid gap-3">
              <label className="flex items-center justify-between gap-3 text-sm">
                Obligatoire pour la série
                <Switch checked={required} onCheckedChange={setRequired} />
              </label>
              <label className="flex items-center justify-between gap-3 text-sm">
                Progression de l&apos;objectif
                <Switch checked={progressive} onCheckedChange={setProgressive} />
              </label>
              {progressive ? (
                <Field label="Palier à chaque progression">
                  <Input inputMode="numeric" value={increment} onChange={(event) => setIncrement(event.target.value)} />
                </Field>
              ) : null}
            </div>
          ) : null}
          {error ? <p className="text-sm text-sys-danger">{error}</p> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {initial ? (
              <Button
                type="button"
                variant="destructive"
                className="h-11"
                onClick={() => {
                  game.removeQuest(initial.id);
                  onOpenChange(false);
                }}
              >
                Supprimer
              </Button>
            ) : null}
            <Button type="button" className="h-11" onClick={save}>
              Enregistrer
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
