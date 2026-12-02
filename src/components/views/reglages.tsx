"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { useGame } from "@/components/game-provider";
import { Field, SystemPanel } from "@/components/system-panel";

export function ReglagesView() {
  const game = useGame();
  const [name, setName] = useState(game.state.player.name);
  const [title, setTitle] = useState(game.state.player.customTitle ?? "");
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
      setError(caught instanceof Error ? caught.message : "Le Système n'a pas pu finir.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-4">
      <SystemPanel kicker="chasseur" title="Profil">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nom">
            <Input value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Titre personnalisé" hint="Laisse vide pour le titre du rang.">
            <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={game.derived.title} />
          </Field>
        </div>
        <Button
          className="mt-3 h-11"
          onClick={() => {
            game.setName(name);
            game.setCustomTitle(title);
            setMessage("Profil mis à jour.");
          }}
        >
          Enregistrer le profil
        </Button>
        <label className="mt-4 flex items-center justify-between gap-3 text-sm">
          Son du Système
          <Switch checked={game.state.settings.sound} onCheckedChange={game.setSound} />
        </label>
      </SystemPanel>

      <SystemPanel kicker="synchronisation" title="Le même coffre sur le PC et le téléphone">
        {!game.configured ? (
          <p className="text-sm leading-6 text-sys-dim">
            Mode local : tout reste dans ce navigateur. Pour partager les données entre Chrome sur Windows et Chrome
            sur ton Samsung, configure Supabase puis redéploie. Les étapes sont dans le README.
          </p>
        ) : game.email ? (
          <div className="grid gap-3">
            <p className="text-sm">
              Connecté avec <span className="text-sys-cyan">{game.email}</span>.
              {game.lastSync ? ` Dernier échange : ${new Date(game.lastSync).toLocaleString("fr-FR")}.` : ""}
            </p>
            <p className="text-sm text-sys-dim">
              État : {game.syncStatus === "synced" ? "synchronisé" : game.syncStatus === "syncing" ? "échange en cours" : game.syncStatus === "error" ? "interrompu" : game.syncStatus === "offline" ? "hors ligne" : "en attente"}.
            </p>
            {game.syncError ? <p className="text-sm text-sys-danger">{game.syncError}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button className="h-11" disabled={pending} onClick={() => void run(() => game.syncNow())}>
                Synchroniser maintenant
              </Button>
              <Button variant="outline" className="h-11" onClick={() => void run(() => game.signOut())}>
                Se déconnecter
              </Button>
            </div>
            <Separator />
            <p className="text-sm text-sys-dim">
              Si les deux appareils divergent, tu peux imposer l&apos;un des deux. L&apos;autre version est remplacée.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" className="h-11" onClick={() => setConfirm("push")}>Envoyer cet appareil</Button>
              <Button variant="secondary" className="h-11" onClick={() => setConfirm("pull")}>Récupérer le coffre</Button>
            </div>
            {confirm ? (
              <div className="border border-cyan-200/40 p-3">
                <p className="text-sm">
                  {confirm === "push"
                    ? "Le coffre distant sera remplacé par les données de cet appareil."
                    : "Les données de cet appareil seront remplacées par le coffre distant."}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    className="h-11"
                    disabled={pending}
                    onClick={() =>
                      void run(async () => {
                        if (confirm === "push") await game.overwriteRemote();
                        else await game.overwriteLocal();
                        setConfirm(null);
                      })
                    }
                  >
                    Confirmer
                  </Button>
                  <Button variant="ghost" className="h-11" onClick={() => setConfirm(null)}>Annuler</Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void run(() => game.signIn(email, password));
            }}
          >
            <p className="text-sm leading-6 text-sys-dim">
              Crée un compte, puis connecte-toi avec le même email sur l&apos;autre appareil. Si un email de
              confirmation arrive, clique le lien avant la première connexion. Utilise un mot de passe que tu ne
              réutilises pas ailleurs.
            </p>
            <Field label="Email">
              <Input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </Field>
            <Field label="Mot de passe" hint="6 caractères minimum.">
              <Input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" className="h-11" disabled={pending}>Se connecter</Button>
              <Button type="button" variant="outline" className="h-11" disabled={pending} onClick={() => void run(() => game.signUp(email, password))}>
                Créer le compte
              </Button>
            </div>
          </form>
        )}
        {message ? <p className="mt-3 text-sm text-sys-cyan">{message}</p> : null}
        {error ? <p className="mt-3 text-sm text-sys-danger">{error}</p> : null}
      </SystemPanel>

      <SystemPanel kicker="installation" title="Chrome, PC et Samsung">
        {game.standalone ? (
          <p className="text-sm text-sys-dim">Le Système est déjà installé sur cet appareil.</p>
        ) : (
          <>
            <p className="text-sm leading-6 text-sys-dim">
              Sur Windows : dans Google Chrome, clique l&apos;icône d&apos;installation à droite de la barre d&apos;adresse,
              ou le menu puis « Installer Système ».
            </p>
            <p className="mt-2 text-sm leading-6 text-sys-dim">
              Sur Samsung : ouvre cette adresse dans Chrome, menu ⋮, puis « Installer l&apos;application » ou
              « Ajouter à l&apos;écran d&apos;accueil ».
            </p>
            {game.canInstall ? (
              <Button className="mt-4 h-11" onClick={() => void game.promptInstall()}>
                Installer le Système
              </Button>
            ) : null}
          </>
        )}
      </SystemPanel>

      <SystemPanel kicker="sauvegarde" title="Fichier et modèles">
        <div className="flex flex-wrap gap-2">
          <Button className="h-11" onClick={game.exportJson}>Exporter JSON</Button>
          <label className="inline-flex h-11 cursor-pointer items-center border border-cyan-200/40 px-4 text-sm">
            Importer JSON
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                void run(() => game.importJson(file));
              }}
            />
          </label>
          <Button variant="outline" className="h-11" onClick={game.restoreQuests}>
            Restaurer les quêtes manquantes
          </Button>
        </div>
        <p className="mt-3 text-sm text-sys-dim">
          L&apos;import fusionne avec ce qui est déjà là. Rien n&apos;est envoyé tant que tu n&apos;es pas connecté au coffre.
        </p>
      </SystemPanel>
    </div>
  );
}
