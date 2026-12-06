# Système

Le Système personnel de Kyllian, dans l'esprit des écrans bleus de *Solo Leveling*. Quêtes quotidiennes, sport léger, routine du matin, lecture, argent et ventes Vinted. L'interface est en français. L'application s'installe comme une application Chrome, fonctionne hors ligne, et peut synchroniser le PC et le téléphone.

Adresse publique, une fois GitHub Pages activé : [https://aronsonkyllian-ux.github.io/systeme-leveling/](https://aronsonkyllian-ux.github.io/systeme-leveling/).

## Lancer en local

```bash
npm install
npm run dev
```

Ouvre [http://127.0.0.1:43123/systeme-leveling/](http://127.0.0.1:43123/systeme-leveling/).

Le coffre Supabase est déjà branché (clé anon dans `.env.production` et dans la configuration de build). Les données saisies restent d'abord sur l'appareil, puis partent vers Supabase dès que tu es connecté.

Le mode développement ne propose pas l'installation Chrome. Pour tester la version installable, celle qui sera publiée :

```bash
npm run build
npm run preview
```

Puis ouvre la même adresse, avec le chemin `/systeme-leveling/`.

```bash
npm test
```


## Radar crypto

L'onglet **Radar** affiche les deux feux papier d'Odin (ETH long terme et bot DCA), les raisons chiffrées, le plan en tranches, le marché du jour et l'historique. C'est un outil d'aide à la décision, **papier uniquement — pas un conseil financier**. Aucun ordre n'est passé depuis le site.

Les données sont un JSON publié chaque matin dans `public/data/radar.json` (et un historique compact dans `public/data/radar-history.json`).

### Publier un verdict

Le script `scripts/publish-radar.sh` lit le fichier écrit par Odin, le vérifie, le copie dans un **clone séparé** (`/workspace/leveling-radar-publish`, jamais la copie de travail principale), met à jour l'historique (dédupliqué par `updated_at`, 180 entrées max), puis ne commite et ne pousse que ces deux fichiers. Un rejet de push déclenche une seule nouvelle tentative après `fetch` + `rebase`. Le script n'affiche jamais le jeton.

```bash
# Par défaut, lit /workspace/okx-scanner/data/radar_site.json
scripts/publish-radar.sh

# Ou un chemin explicite
scripts/publish-radar.sh /chemin/vers/radar_site.json
```

Le fichier doit être un JSON d'objet avec au minimum `version`, `updated_at`, `A.light` et `B.light`. Les autres champs (`reasons`, `plan`, `bot`, `market`, `vetoes`, `sources`, `changed`…) sont facultatifs.

Le workflow GitHub Pages se lance tout seul après le push. Sur le site, l'onglet Radar interroge ces JSON sans cache navigateur (`cache: 'no-store'`) ; le service worker les sert en réseau d'abord, avec repli hors ligne sur la dernière copie connue.

## 1. Le coffre Supabase

Le projet est déjà créé en `eu-west-3`. La table `saves` et les règles d'accès sont en place. La clé utilisée par l'application est la clé **anon**, publique par conception. Ne mets jamais la clé `service_role` dans ce dépôt.

Dans l'application : **Réglages → Synchronisation**. Crée le compte avec ton email et un mot de passe d'au moins 6 caractères. Si la confirmation d'email est encore activée, le Système te le dit : ouvre le message, clique le lien, puis reviens te connecter. Sur le téléphone, ouvre la même adresse publique et connecte-toi avec **le même email**.

Ce qui est saisi hors ligne part tout seul au retour du réseau, tant que la session est ouverte. Le point en haut à droite passe au cyan quand l'échange a réussi.

Dans Supabase, **Authentication → URL Configuration**, ajoute cette adresse :

- Site URL : `https://aronsonkyllian-ux.github.io/systeme-leveling/`
- Redirect URLs : `https://aronsonkyllian-ux.github.io/systeme-leveling/`

Sans ça, le lien de l'email de confirmation peut revenir vers une autre page. Le compte est quand même confirmé : tu peux ensuite te connecter depuis Réglages.

## 2. Publier sur GitHub Pages

Le site est un export statique Next.js, servi sous le sous-chemin `/systeme-leveling/`, comme les autres sites du compte. Le workflow `.github/workflows/pages.yml` construit et déploie à chaque push sur `main`.

Une fois le dépôt poussé, il reste un clic si Pages n'est pas encore sur GitHub Actions :

1. Ouvre le dépôt `aronsonkyllian-ux/systeme-leveling` sur GitHub.
2. **Settings → Pages**.
3. **Build and deployment → Source** : choisis **GitHub Actions** (pas « Deploy from a branch »).
4. Le premier push sur `main` lance le workflow. L'adresse est [https://aronsonkyllian-ux.github.io/systeme-leveling/](https://aronsonkyllian-ux.github.io/systeme-leveling/).

Les variables Supabase sont déjà dans le workflow et dans `.env.production`. Rien à coller dans les secrets GitHub.

## 3. Installer sur Chrome (Windows)

1. Ouvre [https://aronsonkyllian-ux.github.io/systeme-leveling/](https://aronsonkyllian-ux.github.io/systeme-leveling/) dans **Google Chrome**.
2. Dans la barre d'adresse, à droite, clique l'icône d'installation (un écran avec une flèche).
3. Si elle n'est pas là : menu ⋮ → **Installer Système**, ou **Ajouter** / **Cast, save, and share → Installer la page en tant qu'application**, selon la version de Chrome.
4. L'application s'ouvre dans sa propre fenêtre.

L'installation n'apparaît qu'en `https` (l'adresse GitHub Pages), ou en local après `npm run build` puis `npm run preview`. Un simple `npm run dev` ne suffit pas.

## 4. Installer sur un Samsung (Chrome Android)

1. Sur le téléphone, ouvre **Google Chrome** (pas l'application Samsung Internet).
2. Va sur [https://aronsonkyllian-ux.github.io/systeme-leveling/](https://aronsonkyllian-ux.github.io/systeme-leveling/).
3. Menu ⋮ en haut à droite.
4. **Installer l'application** ou **Ajouter à l'écran d'accueil**.
5. Confirme. L'icône **Système** apparaît sur l'écran d'accueil et s'ouvre en plein écran.
6. Ouvre **Réglages** et connecte-toi avec le même email que sur le PC.

Si le menu ne propose pas l'installation : recharge la page une fois en ligne, vérifie que l'adresse commence par `https://aronsonkyllian-ux.github.io/systeme-leveling/`, et que Chrome est à jour.

## Hors ligne

Après une première ouverture en ligne, l'interface reste disponible sans réseau. Les quêtes, dépenses et livres sont écrits tout de suite sur l'appareil. Au retour de la connexion, l'application renvoie le coffre si tu es connecté. Un bandeau « Hors ligne » s'affiche en haut.

## Ce que fait le Système

- Niveau, barre d'XP, rangs E → D → C → B → A → S, titre, série.
- Quêtes quotidiennes qui se réinitialisent chaque jour. Celles marquées **obligatoires** comptent pour la série. Si la veille n'est pas close, une **zone de pénalité** rappelle de valider hier ou de repartir. Pas de perte d'XP.
- Quêtes principales jusqu'au 31 décembre 2027 : jours de sport, routine, épargne, livres. Les objectifs se modifient.
- Sport : pompes, squats, gainage, extensions lombaires sur chaise romaine, curls haltères 5 kg, shaker de protéines. Les répétitions montent avec **Progresser**.
- Routine du matin : heure de lever, eau, 20 minutes sans téléphone, exercices, lecture.
- Lecture : minutes du jour et livres (objectif annuel, 12 par défaut).
- Argent : salaire, charges fixes, dépenses du jour (utile / inutile), épargne, reste à vivre, plafonds, historique.
- Rapport de mois : totaux, inutiles, plafonds dépassés, petits achats répétés, taux d'épargne, conseils.
- Vinted : annonces, remontées, messages, colis, gains du jour. Les gains comptent comme un revenu dans Argent.

Tu peux ajouter, modifier et supprimer les quêtes. **Réglages → Restaurer les quêtes manquantes** remet les modèles effacés sans écraser celles que tu as réécrites. **Exporter JSON** fait une copie de secours.
