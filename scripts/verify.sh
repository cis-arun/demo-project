#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "${ROOT}/scripts/common.sh"
require_command kubectl
require_command kind
cluster="$(detect_kind_cluster)"
echo "Kubernetes context and node versions:"
kubectl config current-context
kubectl get nodes -o wide
kubectl version
echo "Application resources:"
kubectl -n employee-app get deployments,pods,services,ingress,pvc,statefulsets -o wide
echo "Argo CD application:"
kubectl -n argocd get applications.argoproj.io employee-management -o wide
echo "Cluster: ${cluster}"
echo "Application endpoint: http://employee.local"
