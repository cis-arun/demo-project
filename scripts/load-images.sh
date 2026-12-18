#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "${ROOT}/scripts/common.sh"
require_command kubectl
require_command kind
cluster="$(detect_kind_cluster)"
kubectl get nodes -o wide
kind load docker-image employee-frontend:1.0 employee-backend:1.0 --name "${cluster}"
echo "Loaded employee-frontend:1.0 and employee-backend:1.0 into KIND cluster ${cluster}."
