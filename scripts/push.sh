#!/usr/bin/env bash
# Push the current commit to a branch that may have moved during a long run.
#   scripts/push.sh <branch>
set -euo pipefail
branch=$1
for try in 1 2 3 4 5; do
  git push origin "HEAD:$branch" && exit 0
  echo "push $try refused; rebasing on $branch"
  git pull --rebase origin "$branch"
  sleep $((try * 2))
done
echo "could not push to $branch" >&2
exit 1
