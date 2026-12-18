#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
bash "${ROOT}/scripts/build-images.sh"
bash "${ROOT}/scripts/load-images.sh"
kubectl -n employee-app rollout restart deployment/employee-frontend deployment/employee-backend
kubectl -n employee-app rollout status deployment/employee-frontend --timeout=180s
kubectl -n employee-app rollout status deployment/employee-backend --timeout=180s
