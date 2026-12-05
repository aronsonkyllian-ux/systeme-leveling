"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGame } from "@/components/game-provider";
import { useGo } from "@/components/go-context";
import { Field, Meter, SystemPanel } from "@/components/system-panel";
import { formatEUR, parseAmount } from "@/lib/format";
import { formatMonth, formatShortDate, monthOf, nowStamp, shiftMonth, uid } from "@/lib/dates";
import { goalProgress, monthSnapshot } from "@/lib/money";
import { CATEGORIES, type CategoryBudget, type Expense, type FixedExpense, type Useful } from "@/lib/types";

export function ArgentView() {
  const game = useGame();
  const go = useGo();
  const [month, setMonth] = useState(monthOf(game.today));
  const snapshot = monthSnapshot(game.state, month, game.today);
  const categories = useMemo(() => {
    const set = new Set<string>(CATEGORIES);
    for (const item of game.state.expenses) if (!item.deletedAt) set.add(item.category);
    for (const item of game.state.fixedExpenses) if (!item.deletedAt) set.add(item.category);
    return [...set];
  }, [game.state.expenses, game.state.fixedExpenses]);

  return (
    <div className="grid gap-4">
      <SystemPanel
        kicker="argent"
        title={formatMonth(month)}
        action={
          <Button variant="outline" className="h-11" onClick={() => { game.setReportMonth(month); go("/rapport"); }}>
            Rapport
          </Button>
        }
      >
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="h-11" onClick={() => setMonth((value) => shiftMonth(value, -1))}>
            Mois précédent
          </Button>
          {month < monthOf(game.today) ? (
            <Button variant="outline" className="h-11" onClick={() => setMonth((value) => shiftMonth(value, 1))}>
              Mois suivant
            </Button>
          ) : null}
        </div>
        <p className="sys-rank mt-4 text-4xl text-white">{formatEUR(snapshot.remaining)}</p>
        <p className="text-sm text-sys-dim">
          {snapshot.salaryMissing ? "Reste à vivre, salaire non saisi." : "Reste à vivre après charges, dépenses, épargne et ETH."}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
          <div><dt className="text-sys-dim">Revenus</dt><dd className="font-mono">{formatEUR(snapshot.income)}</dd></div>
          <div><dt className="text-sys-dim">Charges fixes</dt><dd className="font-mono">{formatEUR(snapshot.fixedTotal)}</dd></div>
          <div><dt className="text-sys-dim">Dépenses</dt><dd className="font-mono">{formatEUR(snapshot.variableTotal)}</dd></div>
          <div><dt className="text-sys-dim">Épargne</dt><dd className="font-mono">{formatEUR(snapshot.savingsTotal)}</dd></div>
          <div><dt className="text-sys-dim">ETH investi</dt><dd className="font-mono">{formatEUR(snapshot.cryptoTotal)}</dd></div>
        </dl>
        {snapshot.perDay != null && snapshot.daysLeft != null ? (
          <p className="mt-3 text-sm text-sys-dim">
            Environ {formatEUR(snapshot.perDay)} par jour sur {snapshot.daysLeft} jour{snapshot.daysLeft > 1 ? "s" : ""}.
            Les ventes Vinted ne sont pas comptées ici : c&apos;est un business à part.
          </p>
        ) : null}
      </SystemPanel>

      <SalaryBox key={month} month={month} amount={snapshot.salary} />
      <ExpenseBox key={month} month={month} categories={categories} today={month === monthOf(game.today) ? game.today : `${month}-01`} />
      <FixedBox categories={categories} month={month} />
      <GoalsBox today={game.today} />
      <SavingBox today={game.today} month={month} />
      <BudgetBox categories={categories} />
    </div>
  );
}

function SalaryBox({ month, amount }: { month: string; amount: number | null }) {
  const game = useGame();
  const [value, setValue] = useState(amount != null ? String(amount) : "");
  const [error, setError] = useState("");
  return (
    <SystemPanel kicker="revenu" title="Salaire du mois">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Montant">
          <Input inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} placeholder="0,00" />
        </Field>
        <Button
          className="h-11"
          onClick={() => {
            const parsed = parseAmount(value);
            if (parsed == null) {
              setError("Montant invalide.");
              return;
            }
            setError("");
            game.setSalary(month, parsed);
          }}
        >
          Enregistrer
        </Button>
        {amount != null ? (
          <Button variant="ghost" className="h-11" onClick={() => { setValue(""); game.setSalary(month, null); }}>
            Effacer
          </Button>
        ) : null}
      </div>
      {error ? <p className="mt-2 text-sm text-sys-danger">{error}</p> : null}
    </SystemPanel>
  );
}

function ExpenseBox({ month, categories, today }: { month: string; categories: string[]; today: string }) {
  const game = useGame();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Alimentation");
  const [note, setNote] = useState("");
  const [useful, setUseful] = useState<Useful>("neutre");
  const [date, setDate] = useState(today);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const rows = game.state.expenses
    .filter((item) => !item.deletedAt && item.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

  function save() {
    const parsed = parseAmount(amount);
    if (parsed == null || parsed <= 0) {
      setError("Indique un montant supérieur à zéro.");
      return;
    }
    if (!category.trim()) {
      setError("Indique une catégorie.");
      return;
    }
    const expense: Expense = {
      id: editing ?? uid(),
      date,
      amount: parsed,
      category: category.trim(),
      note: note.trim(),
      useful,
      updatedAt: nowStamp(),
      deletedAt: null,
    };
    game.saveExpense(expense);
    setEditing(null);
    setAmount("");
    setNote("");
    setUseful("neutre");
    setError("");
  }

  return (
    <SystemPanel kicker="dépenses variables" title="Ce qui est sorti">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Montant"><Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="12,50" /></Field>
        <Field label="Date"><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
        <Field label="Catégorie">
          <Input list="categories-depense" value={category} onChange={(event) => setCategory(event.target.value)} />
          <datalist id="categories-depense">{categories.map((item) => <option key={item} value={item} />)}</datalist>
        </Field>
        <Field label="Note"><Input value={note} onChange={(event) => setNote(event.target.value)} placeholder="café, courses…" /></Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {(["utile", "inutile", "neutre"] as Useful[]).map((item) => (
          <Button key={item} type="button" variant={useful === item ? "default" : "outline"} className="h-11" onClick={() => setUseful(item)}>
            {item === "neutre" ? "Non classé" : item === "utile" ? "Utile" : "Inutile"}
          </Button>
        ))}
      </div>
      {error ? <p className="mt-2 text-sm text-sys-danger">{error}</p> : null}
      <Button className="mt-3 h-11" onClick={save}>{editing ? "Mettre à jour" : "Ajouter la dépense"}</Button>
      {rows.length === 0 ? <p className="mt-4 text-sm text-sys-dim">Aucune dépense ce mois. Le Système attend ton rapport.</p> : null}
      {rows.map((row) => (
        <div key={row.id} className="sys-row">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{formatEUR(row.amount)} · {row.category}</p>
            <p className="text-xs text-sys-dim">
              {formatShortDate(row.date)} {row.note ? `· ${row.note}` : ""} · {row.useful === "neutre" ? "non classé" : row.useful}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <Button variant="outline" className="h-10" onClick={() => {
              setEditing(row.id);
              setAmount(String(row.amount));
              setCategory(row.category);
              setNote(row.note);
              setUseful(row.useful);
              setDate(row.date);
            }}>Modifier</Button>
            <Button variant="ghost" className="h-10" onClick={() => game.deleteExpense(row.id)}>Retirer</Button>
          </div>
        </div>
      ))}
    </SystemPanel>
  );
}

function FixedBox({ categories, month }: { categories: string[]; month: string }) {
  const game = useGame();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Logement");
  const [error, setError] = useState("");
  const rows = game.state.fixedExpenses.filter((item) => !item.deletedAt);

  function save() {
    const parsed = parseAmount(amount);
    if (!name.trim() || parsed == null || parsed <= 0) {
      setError("Nom et montant requis.");
      return;
    }
    const expense: FixedExpense = {
      id: uid(),
      name: name.trim(),
      amount: parsed,
      category: category.trim() || "Autre",
      fromMonth: month,
      untilMonth: null,
      updatedAt: nowStamp(),
      deletedAt: null,
    };
    game.saveFixed(expense);
    setName("");
    setAmount("");
    setError("");
  }

  return (
    <SystemPanel kicker="charges fixes" title="Chaque mois">
      <p className="mb-3 text-sm text-sys-dim">
        Stopper une charge la laisse dans le mois en cours et l&apos;enlève des suivants. La supprimer l&apos;efface aussi du passé.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Nom"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Loyer, téléphone…" /></Field>
        <Field label="Montant"><Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></Field>
        <Field label="Catégorie">
          <Input list="categories-fixe" value={category} onChange={(event) => setCategory(event.target.value)} />
          <datalist id="categories-fixe">{categories.map((item) => <option key={item} value={item} />)}</datalist>
        </Field>
      </div>
      {error ? <p className="mt-2 text-sm text-sys-danger">{error}</p> : null}
      <Button className="mt-3 h-11" onClick={save}>Ajouter la charge</Button>
      {rows.length === 0 ? <p className="mt-4 text-sm text-sys-dim">Aucune charge fixe. Ajoute le loyer, les abonnements, l&apos;assurance.</p> : null}
      {rows.map((row) => {
        const active = !row.untilMonth || row.untilMonth >= month;
        return (
          <div key={row.id} className="sys-row">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{row.name} · {formatEUR(row.amount)}</p>
              <p className="text-xs text-sys-dim">
                {row.category} · depuis {row.fromMonth} {row.untilMonth ? `· jusqu'à ${row.untilMonth}` : "· en cours"}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              {active ? (
                <Button variant="outline" className="h-10" onClick={() => game.stopFixed(row.id)}>Stopper</Button>
              ) : (
                <Button variant="outline" className="h-10" onClick={() => game.reviveFixed(row.id)}>Réactiver</Button>
              )}
              <Button variant="ghost" className="h-10" onClick={() => game.deleteFixed(row.id)}>Supprimer</Button>
            </div>
          </div>
        );
      })}
    </SystemPanel>
  );
}

function GoalsBox({ today }: { today: string }) {
  const game = useGame();
  const goals = goalProgress(game.state);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState<string | null>(null);
  const [deposit, setDeposit] = useState("");

  return (
    <SystemPanel kicker="objectifs d'épargne" title="Les sommes que tu vises">
      {goals.length === 0 ? (
        <p className="text-sm leading-6 text-sys-dim">
          Choisis un nom et la somme que tu veux atteindre. La barre se remplit à chaque euro mis de côté pour cet objectif.
        </p>
      ) : null}
      <div className="grid gap-4">
        {goals.map(({ goal, saved, ratio }) => {
          const reached = saved >= goal.target && goal.target > 0;
          return (
            <div key={goal.id} className="sys-stat">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <p className="font-semibold">{goal.name}</p>
                <p className="font-mono text-sm text-sys-cyan">{Math.floor(ratio * 100)} %</p>
              </div>
              <Meter value={saved} max={goal.target} label={goal.name} />
              <p className="mt-1 font-mono text-xs text-sys-dim">
                {formatEUR(saved)} / {formatEUR(goal.target)}
                {reached ? " · objectif atteint" : ` · il reste ${formatEUR(goal.target - saved)}`}
              </p>
              {adding === goal.id ? (
                <div className="mt-3 flex gap-2">
                  <Input inputMode="decimal" value={deposit} onChange={(event) => setDeposit(event.target.value)} placeholder="Montant mis de côté" aria-label={`Ajouter à ${goal.name}`} />
                  <Button
                    className="h-11"
                    onClick={() => {
                      const parsed = parseAmount(deposit);
                      if (parsed == null || parsed <= 0) return;
                      game.saveSaving({ id: uid(), date: today, amount: parsed, note: "", goalId: goal.id, updatedAt: nowStamp(), deletedAt: null });
                      setDeposit("");
                      setAdding(null);
                    }}
                  >
                    Ajouter
                  </Button>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="secondary" className="h-11" onClick={() => setAdding(goal.id)}>Mettre de côté</Button>
                  <Button variant="ghost" className="h-11" onClick={() => game.deleteGoal(goal.id)}>Supprimer</Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
        <Field label="Nom de l'objectif"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Voyage, matelas, 1 000 € de côté…" /></Field>
        <Field label="Somme visée (€)"><Input inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} placeholder="1000" /></Field>
        <Button
          className="h-11"
          onClick={() => {
            const parsed = parseAmount(target);
            if (!name.trim() || parsed == null || parsed <= 0) {
              setError("Donne un nom et une somme visée.");
              return;
            }
            game.saveGoal({ id: uid(), name: name.trim(), target: parsed, createdOn: today, updatedAt: nowStamp(), deletedAt: null });
            setName("");
            setTarget("");
            setError("");
          }}
        >
          Créer l&apos;objectif
        </Button>
      </div>
      {error ? <p className="mt-2 text-sm text-sys-danger">{error}</p> : null}
    </SystemPanel>
  );
}

function SavingBox({ today, month }: { today: string; month: string }) {
  const game = useGame();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today);
  const [goalId, setGoalId] = useState("");
  const [error, setError] = useState("");
  const rows = game.state.savings.filter((item) => !item.deletedAt && item.date.startsWith(month));
  const goals = goalProgress(game.state);

  return (
    <SystemPanel kicker="épargne" title="Mis de côté">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Montant"><Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></Field>
        <Field label="Pour quel objectif ?">
          <select className="sys-select h-11 border px-3" value={goalId} onChange={(event) => setGoalId(event.target.value)}>
            <option value="">Sans objectif précis</option>
            {goals.map((row) => (
              <option key={row.goal.id} value={row.goal.id}>{row.goal.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Date"><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
        <Field label="Note"><Input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Livret, virement…" /></Field>
      </div>
      {error ? <p className="mt-2 text-sm text-sys-danger">{error}</p> : null}
      <Button
        className="mt-3 h-11"
        onClick={() => {
          const parsed = parseAmount(amount);
          if (parsed == null || parsed <= 0) {
            setError("Indique un montant.");
            return;
          }
          game.saveSaving({ id: uid(), date, amount: parsed, note: note.trim(), goalId: goalId || null, updatedAt: nowStamp(), deletedAt: null });
          setAmount("");
          setNote("");
          setError("");
        }}
      >
        Enregistrer l&apos;épargne
      </Button>
      {rows.map((row) => (
        <div key={row.id} className="sys-row">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{formatEUR(row.amount)}</p>
            <p className="text-xs text-sys-dim">
              {row.date}
              {row.goalId ? ` · ${goals.find((item) => item.goal.id === row.goalId)?.goal.name ?? "Objectif supprimé"}` : ""}
              {row.note ? ` · ${row.note}` : ""}
            </p>
          </div>
          <Button variant="ghost" className="h-11" onClick={() => game.deleteSaving(row.id)}>Retirer</Button>
        </div>
      ))}
    </SystemPanel>
  );
}

function BudgetBox({ categories }: { categories: string[] }) {
  const game = useGame();
  const [category, setCategory] = useState("Loisirs");
  const [amount, setAmount] = useState("");
  const rows = game.state.categoryBudgets.filter((item) => !item.deletedAt);

  return (
    <SystemPanel kicker="plafonds" title="Budgets du mois">
      <p className="mb-3 text-sm text-sys-dim">Le rapport signale une catégorie quand le fixe et le variable dépassent le plafond.</p>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Catégorie">
          <Input list="categories-budget" value={category} onChange={(event) => setCategory(event.target.value)} />
          <datalist id="categories-budget">{categories.map((item) => <option key={item} value={item} />)}</datalist>
        </Field>
        <Field label="Plafond">
          <Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Button
          className="h-11"
          onClick={() => {
            const parsed = parseAmount(amount);
            if (!category.trim() || parsed == null) return;
            const budget: CategoryBudget = {
              id: category.trim().toLowerCase(),
              category: category.trim(),
              amount: parsed,
              updatedAt: nowStamp(),
              deletedAt: null,
            };
            game.saveBudget(budget);
            setAmount("");
          }}
        >
          Fixer
        </Button>
      </div>
      {rows.map((row) => (
        <div key={row.id} className="sys-row">
          <p className="min-w-0 flex-1">{row.category} · {formatEUR(row.amount)}</p>
          <Button variant="ghost" className="h-11" onClick={() => game.deleteBudget(row.id)}>Retirer</Button>
        </div>
      ))}
    </SystemPanel>
  );
}
