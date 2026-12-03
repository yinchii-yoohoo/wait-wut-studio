#!/usr/bin/env bash
# Publish one rendered job to the renders branch right away (so videos appear one by one).
# usage: scripts/publish.sh <job id>
set -euo pipefail
ID="$1"
git config user.name "wait-wut-bot"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
for attempt in 1 2 3; do
  rm -rf /tmp/pub && git worktree prune
  if git fetch --depth=1 origin renders:refs/remotes/origin/renders 2>/dev/null; then
    git worktree add -f -B renders /tmp/pub origin/renders >/dev/null
  else
    EMPTY=$(git hash-object -t tree /dev/null)
    git branch -f renders "$(git commit-tree "$EMPTY" -m "renders branch")"
    git worktree add -f /tmp/pub renders >/dev/null
  fi
  mkdir -p "/tmp/pub/$ID"
  cp renders/"$ID"* "/tmp/pub/$ID/"
  (cd /tmp/pub && git add -A && (git commit -qm "render: $ID" || true) && git push -q origin renders) && exit 0
  sleep 5
done
exit 1
