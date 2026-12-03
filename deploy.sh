#!/usr/bin/env bash
set -euo pipefail

cd ~/PROJECTS/node/sweet-haven-site

MSG="${1:-Update Sweet Haven storefront, booking page, and encrypted admin}"
BACKUP_BRANCH="backup-$(date +%Y%m%d-%H%M%S)"

rm -f build-admin.js change-pass.js upgrade-admin.js
git branch "$BACKUP_BRANCH"
echo "Backup branch created: $BACKUP_BRANCH"

if [ -z "${GITHUB_TOKEN:-}" ]; then
    read -rsp "Enter GitHub Personal Access Token: " GITHUB_TOKEN
    echo
    export GITHUB_TOKEN
fi

GITHUB_USER="${GITHUB_USER:-yuriabida3-wq}"
ASKPASS_FILE="$(mktemp)"
cleanup() { rm -f "$ASKPASS_FILE"; }
trap cleanup EXIT

cat > "$ASKPASS_FILE" <<ASKEOF
#!/usr/bin/env sh
case "\$1" in
  *Username*) printf '%s\n' "$GITHUB_USER" ;;
  *) printf '%s\n' "$GITHUB_TOKEN" ;;
esac
ASKEOF
chmod 700 "$ASKPASS_FILE"

git add .env.example index.html style.css script.js booking.html booking.js track.html receipt.js sweethaven.html functions logo3.webp logo3.png poster.webp _headers deploy.sh
git commit -m "$MSG" || echo "No new changes to commit."

GIT_ASKPASS="$ASKPASS_FILE" GIT_TERMINAL_PROMPT=0 git push origin HEAD
echo "Deployed! Cloudflare Pages / Render will auto-update shortly."
