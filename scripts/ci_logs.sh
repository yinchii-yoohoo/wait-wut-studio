#!/usr/bin/env bash
# On a failed or cancelled render job: push this job's logs to the ci-logs branch (folder per job).
# usage: scripts/ci_logs.sh <job name>
NAME="${1:-render}"
git config user.name "wait-wut-bot"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
mkdir -p "/tmp/logs/$NAME" && cp -r logs/* "/tmp/logs/$NAME/" 2>/dev/null || echo "no logs" > "/tmp/logs/$NAME/none.txt"
for attempt in 1 2 3; do
  rm -rf /tmp/ci && git worktree prune
  if git fetch --depth=1 origin ci-logs:refs/remotes/origin/ci-logs 2>/dev/null; then
    git worktree add -f -B ci-logs /tmp/ci origin/ci-logs >/dev/null
  else
    EMPTY=$(git hash-object -t tree /dev/null)
    git branch -f ci-logs "$(git commit-tree "$EMPTY" -m "ci logs")"
    git worktree add -f /tmp/ci ci-logs >/dev/null
  fi
  rm -rf "/tmp/ci/$NAME" && cp -r "/tmp/logs/$NAME" "/tmp/ci/$NAME"
  (cd /tmp/ci && git add -A && (git commit -qm "logs: $NAME (run $GITHUB_RUN_ID)" || true) && git push -q origin ci-logs) && exit 0
  sleep 3
done
