#!/bin/zsh
set -e
cd "$(dirname "$0")"
task_node=""
if [[ -x "$HOME/.nvm/versions/node/v24.19.0/bin/node" ]]; then
  task_node="$HOME/.nvm/versions/node/v24.19.0/bin/node"
else
  task_node="$(command -v node || true)"
fi
if [[ -z "$task_node" ]] || ! "$task_node" -e 'process.exit(Number(process.versions.node.split(".")[0])>24||(Number(process.versions.node.split(".")[0])===24&&Number(process.versions.node.split(".")[1])>=12)?0:1)'; then
  print "Install Node.js 24.12 or later, then reopen this launcher."
  read -k 1
  exit 1
fi
if [[ ! -d node_modules/firebase ]]; then
  task_npm="$(dirname "$task_node")/npm"
  "$task_node" "$task_npm" ci --no-audit --no-fund
fi
exec "$task_node" launch.cjs
