"use client";

import { useRef, useState } from "react";
import { Download, Pencil, Trash2, Upload } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { BalanceCard, IncomesCard } from "@/components/account-cards";
import { CATEGORY_ICONS, CategoryIcon, Field, Glass, Segmented, colorAt, euro, parseEuro } from "@/components/kit";
import { nowStamp } from "@/lib/dates";
import { categoryId } from "@/lib/defaults";
import { activeCategories, upsertById } from "@/lib/finance";
import { BUCKET_LABELS, type Bucket, type Category } from "@/lib/types";

const BUCKET_OPTIONS: { value: Bucket; label: string }[] = [
  { value: "besoins", label: "Besoins" },
  { value: "envies", label: "Envies" },
  { value: "epargne", label: "Épargne" },
];

export function ReglagesView() {
  return (
    <>
      <h1 className="text-xl font-semibold">Réglages</h1>
      <MonthSettings />
      <IncomesCard />
      <BalanceCard />
      <CategoriesCard />
      <SyncCard />
      <DataCard />
      <InstallCard />
    </>
  );
}

function MonthSettings() {
  const app = useFinance();
  const settings = app.state.settings;
  const [payDay, setPayDay] = useState(String(settings.payDay));
  const [tr, setTr] = useState(settings.planned.tradeRepublic ? String(settings.planned.tradeRepublic) : "");
  const [crypto, setCrypto] = useState(settings.planned.crypto ? String(settings.planned.crypto) : "");
  const [projects, setProjects] = useState(settings.planned.projects ? String(settings.planned.projects) : "");
  const [error, setError] = useState("");

  return (
    <Glass kicker="Chaque mois" title="Paye et épargne prévue">
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const day = Math.round(Number(payDay));
          const values = [tr, crypto, projects].map((value) => (value.trim() ? parseEuro(value) : 0));
          if (!Number.isFinite(day) || day < 1 || day > 31 || values.some((value) => value == null || value < 0)) {
            setError("Vérifie le jour (1 à 31) et les montants.");
            return;
          }
          setError("");
          const [tradeRepublic, cryptoValue, projectsValue] = values as number[];
          app.update(
            (state) => ({
              ...state,
              settings: { ...state.settings, payDay: day, planned: { tradeRepublic, crypto: cryptoValue, projects: projectsValue }, updatedAt: nowStamp() },
            }),
            "Réglages enregistrés",
          );
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Jour de la paye" hint="Sert au compte à rebours avant la prochaine paye.">
            <input className="glass-input" inputMode="numeric" value={payDay} onChange={(event) => setPayDay(event.target.value)} />
          </Field>
          <Field label="Trade Republic par mois (€)" hint="Montant que tu prévois de verser chaque mois.">
            <input className="glass-input" inputMode="decimal" value={tr} onChange={(event) => setTr(event.target.value)} placeholder="0" />
          </Field>
          <Field label="Crypto par mois (€)">
            <input className="glass-input" inputMode="decimal" value={crypto} onChange={(event) => setCrypto(event.target.value)} placeholder="0" />
          </Field>
          <Field label="Projets par mois (€)" hint="Vacances, fonds d'urgence…">
            <input className="glass-input" inputMode="decimal" value={projects} onChange={(event) => setProjects(event.target.value)} placeholder="0" />
          </Field>
        </div>
        <p className="text-xs text-white/50">
          Si tu verses plus que prévu, c&apos;est le montant réel qui compte. Prévu en tout : {euro(settings.planned.tradeRepublic + settings.planned.crypto + settings.planned.projects, 0)} par mois.
        </p>
        {error ? <p className="text-sm text-rose-300">{error}</p> : null}
        <div>
          <button type="submit" className="add-btn">Enregistrer</button>
        </div>
      </form>
    </Glass>
  );
}

function CategoriesCard() {
  const app = useFinance();
  const categories = activeCategories(app.state);
  const [editing, setEditing] = useState<Category | "new" | null>(null);

  return (
    <Glass
      kicker="Catégories"
      title="Catégories et groupes 50/30/20"
      action={<button type="button" className="add-btn" onClick={() => setEditing("new")}>+ Ajouter</button>}
    >
      {editing === "new" ? <CategoryForm initial={null} onDone={() => setEditing(null)} /> : null}
      <ul className="grid gap-1">
        {categories.map((category, index) => (
          <li key={category.id}>
            <div className="row">
              <CategoryIcon icon={category.icon} color={colorAt(index)} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{category.name}</p>
                <p className="text-xs text-white/55">
                  {BUCKET_LABELS[category.bucket]}
                  {category.cap != null ? ` · plafond ${euro(category.cap, 0)}` : ""}
                </p>
              </div>
              <button type="button" className="icon-btn" aria-label={`Modifier ${category.name}`} onClick={() => setEditing(category)}>
                <Pencil />
              </button>
            </div>
            {editing !== "new" && editing?.id === category.id ? <CategoryForm initial={category} onDone={() => setEditing(null)} /> : null}
          </li>
        ))}
      </ul>
    </Glass>
  );
}

function CategoryForm({ initial, onDone }: { initial: Category | null; onDone: () => void }) {
  const app = useFinance();
  const [name, setName] = useState(initial?.name ?? "");
  const [icon, setIcon] = useState(initial?.icon ?? "autre");
  const [bucket, setBucket] = useState<Bucket>(initial?.bucket ?? "envies");
  const [cap, setCap] = useState(initial?.cap != null ? String(initial.cap).replace(".", ",") : "");
  const [error, setError] = useState("");
  const isOther = initial?.name.toLowerCase() === "autre";

  function submit() {
    const clean = name.trim();
    if (!clean) {
      setError("Donne un nom.");
      return;
    }
    const clash = activeCategories(app.state).find((item) => item.name.toLowerCase() === clean.toLowerCase() && item.id !== initial?.id);
    if (clash) {
      setError("Cette catégorie existe déjà.");
      return;
    }
    const capValue = cap.trim() ? parseEuro(cap) : null;
    if (cap.trim() && (capValue == null || capValue < 0)) {
      setError("Plafond invalide.");
      return;
    }
    const now = nowStamp();
    const oldName = initial?.name;
    app.update(
      (state) => {
        const existing = initial ?? state.categories.find((item) => item.id === categoryId(clean));
        const record: Category = {
          id: existing?.id ?? categoryId(clean),
          name: clean,
          icon,
          bucket,
          cap: capValue && capValue > 0 ? capValue : null,
          sort: existing?.sort ?? state.categories.reduce((max, item) => Math.max(max, item.sort), 0) + 10,
          updatedAt: now,
          deletedAt: null,
        };
        const renamed = oldName && oldName !== clean;
        const rename = <T extends { category: string; updatedAt: string }>(list: T[]) =>
          renamed ? list.map((item) => (item.category.toLowerCase() === oldName.toLowerCase() ? { ...item, category: clean, updatedAt: now } : item)) : list;
        return {
          ...state,
          categories: upsertById(state.categories, record),
          expenses: rename(state.expenses),
          fixedExpenses: rename(state.fixedExpenses),
        };
      },
      initial ? "Catégorie modifiée" : "Catégorie ajoutée",
      clean,
    );
    onDone();
  }

  function remove() {
    if (!initial) return;
    if (!window.confirm(`Supprimer « ${initial.name} » ? Ses dépenses passeront dans « Autre ».`)) return;
    const now = nowStamp();
    app.update(
      (state) => {
        const move = <T extends { category: string; updatedAt: string }>(list: T[]) =>
          list.map((item) => (item.category.toLowerCase() === initial.name.toLowerCase() ? { ...item, category: "Autre", updatedAt: now } : item));
        return {
          ...state,
          categories: state.categories.map((item) => (item.id === initial.id ? { ...item, deletedAt: now, updatedAt: now } : item)),
          expenses: move(state.expenses),
          fixedExpenses: move(state.fixedExpenses),
        };
      },
      "Catégorie supprimée",
    );
    onDone();
  }

  return (
    <div className="glass-soft my-2 grid gap-3 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nom">
          <input className="glass-input" value={name} disabled={isOther} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="Plafond mensuel (€)" hint="Facultatif">
          <input className="glass-input" inputMode="decimal" value={cap} onChange={(event) => setCap(event.target.value)} />
        </Field>
      </div>
      <div className="grid gap-1.5">
        <span className="text-xs text-white/60">Groupe 50/30/20</span>
        <Segmented label="Groupe" value={bucket} onChange={setBucket} options={BUCKET_OPTIONS} />
      </div>
      <div className="grid gap-1.5">
        <span className="text-xs text-white/60">Icône</span>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(CATEGORY_ICONS).map(([key, entry]) => (
            <button
              key={key}
              type="button"
              title={entry.label}
              aria-label={entry.label}
              aria-pressed={icon === key}
              className={`icon-choice ${icon === key ? "icon-choice-on" : ""}`}
              onClick={() => setIcon(key)}
            >
              <CategoryIcon icon={key} />
            </button>
          ))}
        </div>
      </div>
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="add-btn" onClick={submit}>Enregistrer</button>
        <button type="button" className="ghost-btn" onClick={onDone}>Annuler</button>
        {initial && !isOther ? (
          <button type="button" className="ghost-btn text-rose-300" onClick={remove}>
            <Trash2 className="size-4" /> Supprimer
          </button>
        ) : null}
      </div>
    </div>
  );
}

function SyncCard() {
  const app = useFinance();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState<null | "push" | "pull">(null);

  async function run(action: () => Promise<string | void>) {
    setError("");
    setMessage("");
    setPending(true);
    try {
      const note = await action();
      setMessage(note || "C'est fait.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "L'opération n'a pas abouti.");
    } finally {
      setPending(false);
    }
  }

  const status =
    app.syncStatus === "synced" ? "synchronisé" : app.syncStatus === "syncing" ? "échange en cours" : app.syncStatus === "error" ? "interrompu" : app.syncStatus === "offline" ? "hors ligne" : "en attente";

  return (
    <Glass kicker="Synchronisation" title="Les mêmes chiffres sur le PC et le téléphone">
      {!app.configured ? (
        <p className="text-sm leading-6 text-white/65">Mode local : tout reste dans ce navigateur. La synchronisation n&apos;est pas configurée sur cette version.</p>
      ) : app.email ? (
        <div className="grid gap-3">
          <p className="text-sm">
            Connecté avec <span className="text-cyan-200">{app.email}</span>.
            {app.lastSync ? ` Dernier échange : ${new Date(app.lastSync).toLocaleString("fr-FR")}.` : ""}
          </p>
          <p className="text-sm text-white/60">État : {status}.</p>
          {app.syncError ? <p className="text-sm text-rose-300">{app.syncError}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="add-btn" disabled={pending} onClick={() => void run(() => app.syncNow())}>Synchroniser maintenant</button>
            <button type="button" className="ghost-btn" onClick={() => void run(() => app.signOut())}>Se déconnecter</button>
          </div>
          <p className="text-sm text-white/60">Si les deux appareils divergent, tu peux imposer l&apos;un des deux. L&apos;autre version est remplacée.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="ghost-btn" onClick={() => setConfirm("push")}>Envoyer cet appareil</button>
            <button type="button" className="ghost-btn" onClick={() => setConfirm("pull")}>Récupérer la version en ligne</button>
          </div>
          {confirm ? (
            <div className="glass-soft p-3">
              <p className="text-sm">
                {confirm === "push" ? "La version en ligne sera remplacée par les données de cet appareil." : "Les données de cet appareil seront remplacées par la version en ligne."}
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="add-btn"
                  disabled={pending}
                  onClick={() =>
                    void run(async () => {
                      if (confirm === "push") await app.overwriteRemote();
                      else await app.overwriteLocal();
                      setConfirm(null);
                    })
                  }
                >
                  Confirmer
                </button>
                <button type="button" className="ghost-btn" onClick={() => setConfirm(null)}>Annuler</button>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => app.signIn(email, password));
          }}
        >
          <p className="text-sm leading-6 text-white/65">
            Crée un compte, puis connecte-toi avec le même email sur l&apos;autre appareil. Si un email de confirmation arrive, clique le lien avant la première connexion.
          </p>
          <Field label="Email">
            <input className="glass-input" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </Field>
          <Field label="Mot de passe" hint="6 caractères minimum.">
            <input className="glass-input" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </Field>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="add-btn" disabled={pending}>Se connecter</button>
            <button type="button" className="ghost-btn" disabled={pending} onClick={() => void run(() => app.signUp(email, password))}>Créer le compte</button>
          </div>
        </form>
      )}
      {message ? <p className="mt-3 text-sm text-cyan-200">{message}</p> : null}
      {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}
    </Glass>
  );
}

function DataCard() {
  const app = useFinance();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  return (
    <Glass kicker="Sauvegarde" title="Exporter ou importer">
      <p className="text-sm leading-6 text-white/65">L&apos;export crée un fichier JSON avec toutes tes données. L&apos;import le fusionne avec ce qui est déjà là, sans rien effacer.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="add-btn" onClick={app.exportJson}>
          <Download className="size-4" /> Exporter
        </button>
        <button type="button" className="ghost-btn" onClick={() => input.current?.click()}>
          <Upload className="size-4" /> Importer
        </button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            setError("");
            setMessage("");
            app.importJson(file).then(setMessage, (caught: unknown) => setError(caught instanceof Error ? caught.message : "Import impossible."));
          }}
        />
      </div>
      {message ? <p className="mt-3 text-sm text-cyan-200">{message}</p> : null}
      {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}
    </Glass>
  );
}

function InstallCard() {
  const app = useFinance();
  return (
    <Glass kicker="Installation" title="Chrome, PC et Samsung">
      {app.standalone ? (
        <p className="text-sm text-white/65">Mes Finances est déjà installée sur cet appareil.</p>
      ) : (
        <>
          <p className="text-sm leading-6 text-white/65">
            Sur Windows : dans Google Chrome, clique l&apos;icône d&apos;installation à droite de la barre d&apos;adresse, ou le menu puis « Installer Mes Finances ».
          </p>
          <p className="mt-2 text-sm leading-6 text-white/65">
            Sur Samsung : ouvre cette adresse dans Chrome, menu ⋮, puis « Installer l&apos;application » ou « Ajouter à l&apos;écran d&apos;accueil ».
          </p>
          {app.canInstall ? (
            <button type="button" className="add-btn mt-4" onClick={() => void app.promptInstall()}>
              Installer Mes Finances
            </button>
          ) : null}
        </>
      )}
    </Glass>
  );
}
