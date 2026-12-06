#!/usr/bin/env bash
# Publie le radar papier d'Odin sur le site Système Leveling.
# Usage :
#   scripts/publish-radar.sh
#   scripts/publish-radar.sh /chemin/vers/radar_site.json
# Par défaut, lit /workspace/okx-scanner/data/radar_site.json.
# Travaille dans un clone séparé /workspace/leveling-radar-publish,
# pour ne jamais entrer en conflit avec la copie de travail principale.
set -euo pipefail

SRC="${1:-/workspace/okx-scanner/data/radar_site.json}"
PUBLISH_DIR="/workspace/leveling-radar-publish"
REPO_HTTPS="https://github.com/aronsonkyllian-ux/systeme-leveling.git"
TOKEN_FILE="/home/box/.gh_leveling"
RADAR_REL="public/data/radar.json"
HISTORY_REL="public/data/radar-history.json"

die() {
  echo "Erreur : $*" >&2
  exit 1
}

[[ -f "$SRC" ]] || die "fichier introuvable : $SRC"

python3 - "$SRC" << 'PY' || die "JSON invalide ou champs obligatoires manquants dans $SRC"
import json, sys
path = sys.argv[1]
try:
    with open(path, encoding="utf-8") as fh:
        data = json.load(fh)
except Exception as exc:
    print(exc, file=sys.stderr)
    sys.exit(1)
if not isinstance(data, dict):
    print("la racine doit être un objet JSON", file=sys.stderr)
    sys.exit(1)
if "version" not in data or not data.get("updated_at"):
    print("champs obligatoires manquants : version, updated_at", file=sys.stderr)
    sys.exit(1)
for side in ("A", "B"):
    block = data.get(side)
    if not isinstance(block, dict) or "light" not in block:
        print(f"champ obligatoire manquant : {side}.light", file=sys.stderr)
        sys.exit(1)
sys.exit(0)
PY

[[ -f "$TOKEN_FILE" ]] || die "jeton GitHub introuvable ($TOKEN_FILE)"
TOKEN=$(tr -d '\n ' < "$TOKEN_FILE")
[[ -n "$TOKEN" ]] || die "jeton GitHub vide"
AUTH=$(printf 'x-access-token:%s' "$TOKEN" | base64 -w0)
unset TOKEN
git_auth() {
  git -c http.extraheader="Authorization: Basic $AUTH" "$@"
}

if [[ -d "$PUBLISH_DIR/.git" ]]; then
  git_auth -C "$PUBLISH_DIR" fetch --prune origin
  git_auth -C "$PUBLISH_DIR" checkout -f main
  git_auth -C "$PUBLISH_DIR" reset --hard origin/main
  git -C "$PUBLISH_DIR" clean -fd
else
  rm -rf "$PUBLISH_DIR"
  git_auth clone "$REPO_HTTPS" "$PUBLISH_DIR"
  git_auth -C "$PUBLISH_DIR" checkout -f main
  git_auth -C "$PUBLISH_DIR" reset --hard origin/main
fi

git -C "$PUBLISH_DIR" config user.name "Kyllian Aronson"
git -C "$PUBLISH_DIR" config user.email "aronsonkyllian-ux@users.noreply.github.com"

mkdir -p "$PUBLISH_DIR/public/data"
cp "$SRC" "$PUBLISH_DIR/$RADAR_REL"

python3 - "$PUBLISH_DIR/$RADAR_REL" "$PUBLISH_DIR/$HISTORY_REL" << 'PY' || die "impossible de mettre à jour l'historique"
import json, sys
from pathlib import Path

radar_path = Path(sys.argv[1])
history_path = Path(sys.argv[2])
data = json.loads(radar_path.read_text(encoding="utf-8"))
A = data.get("A") or {}
B = data.get("B") or {}
market = data.get("market") or {}
entry = {
    "updated_at": data.get("updated_at"),
    "A": {"light": A.get("light"), "label": A.get("label")},
    "B": {"light": B.get("light"), "label": B.get("label")},
    "coin": B.get("coin") or ((B.get("bot") or {}) or {}).get("pair"),
    "btc": (market or {}).get("btc"),
    "eth": (market or {}).get("eth"),
    "fng": (market or {}).get("fng"),
    "regime": (market or {}).get("regime"),
}
history = []
if history_path.exists():
    try:
        loaded = json.loads(history_path.read_text(encoding="utf-8"))
        if isinstance(loaded, list):
            history = loaded
    except json.JSONDecodeError as exc:
        print(f"historique existant illisible : {exc}", file=sys.stderr)
        sys.exit(1)
stamp = entry["updated_at"]
history = [row for row in history if not (isinstance(row, dict) and row.get("updated_at") == stamp)]
history.append(entry)
history.sort(key=lambda row: str((row or {}).get("updated_at") or ""))
history = history[-180:]
history_path.write_text(json.dumps(history, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(stamp)
PY

DAY=$(python3 - "$PUBLISH_DIR/$RADAR_REL" << 'PY'
import json, sys
from datetime import datetime, timezone, timedelta
from zoneinfo import ZoneInfo
data = json.load(open(sys.argv[1], encoding="utf-8"))
raw = data.get("updated_at") or ""
try:
    stamp = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    print(stamp.astimezone(ZoneInfo("Europe/Paris")).date().isoformat())
except Exception:
    print(datetime.now(ZoneInfo("Europe/Paris")).date().isoformat())
PY
)

cd "$PUBLISH_DIR"
git add -- "$RADAR_REL" "$HISTORY_REL"
if git diff --cached --quiet; then
  echo "Radar déjà à jour (aucune modification à publier)."
  exit 0
fi

# Ne committer que ces deux fichiers, même si d'autres changements existent.
git commit -m "Radar crypto $DAY" -- "$RADAR_REL" "$HISTORY_REL" || die "échec du commit"

if ! git_auth push origin HEAD:main; then
  echo "Push rejeté, nouvelle tentative après fetch + rebase…" >&2
  git_auth fetch origin main || die "fetch impossible après rejet du push"
  git_auth rebase origin/main || die "rebase impossible après rejet du push (conflit sur les fichiers radar ?)"
  git_auth push origin HEAD:main || die "second push refusé"
fi

echo "Radar crypto $DAY publié."
