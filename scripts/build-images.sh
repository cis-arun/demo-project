#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "${ROOT}/scripts/common.sh"
require_command docker

docker build --pull -t employee-frontend:1.0 "${ROOT}/frontend"
docker build --pull -t employee-backend:1.0 "${ROOT}/backend"
docker image inspect employee-frontend:1.0 employee-backend:1.0 --format '{{.RepoTags}}'
