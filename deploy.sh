#!/usr/bin/env bash
# Publishes main from this machine: checks and builds the site, then force-pushes dist/ to the
# gh-pages branch. The workflow in .github/workflows/deploy.yml does the same on every push to main
# once it has the BANNED_STRINGS secret (see README.md); this script still works either way.
set -euo pipefail

cd "$(dirname "$0")"
remote=$(git remote get-url origin)

# Only publish what is on main, so the live site can always be traced to a commit.
if [ -n "$(git status --porcelain)" ]; then
  echo "deploy: there are uncommitted changes. Commit or stash them first." >&2
  exit 1
fi
git fetch -q origin main
if [ "$(git rev-parse HEAD)" != "$(git rev-parse FETCH_HEAD)" ]; then
  echo "deploy: this is not the latest commit on main. Merge and push first." >&2
  exit 1
fi
commit=$(git rev-parse --short HEAD)

npm ci
npm run check
npm run build
touch dist/.nojekyll

cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git commit -q -m "Deploy $commit ($(date -u +%Y-%m-%dT%H:%M:%SZ))"
git -c credential.helper='!gh auth git-credential' push --force "$remote" gh-pages
rm -rf .git
