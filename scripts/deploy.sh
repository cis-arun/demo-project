#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "${ROOT}/scripts/common.sh"
require_command kubectl
require_command kind
require_command openssl
require_command envsubst

cluster="$(detect_kind_cluster)"
kubectl get nodes -o wide
kubectl version

if ! kubectl get namespace argocd >/dev/null 2>&1; then
  echo "Argo CD is not installed in namespace argocd. Install/configure it separately; this script will not reinstall it." >&2
  exit 1
fi
if ! kubectl -n argocd get deployment argocd-server >/dev/null 2>&1; then
  echo "Namespace argocd exists, but argocd-server was not found. Check the existing Argo CD installation." >&2
  exit 1
fi
if ! kubectl get storageclass -o jsonpath='{.items[?(@.metadata.annotations.storageclass\.kubernetes\.io/is-default-class=="true")].metadata.name}' | grep -q .; then
  echo "No default StorageClass detected. Configure a KIND-compatible persistent volume provisioner before deploying." >&2
  echo "The database PVC would otherwise remain Pending. No storage provider will be installed automatically." >&2
  exit 1
fi

repo_url="${GIT_REPO_URL:-}"
if [[ -z "${repo_url}" ]]; then
  echo "Set GIT_REPO_URL to the pushed Git repository URL before deployment." >&2
  exit 1
fi
if [[ "${repo_url}" == *REPLACE_WITH_OWNER* ]]; then
  echo "GIT_REPO_URL must be a real repository URL, not the template value." >&2
  exit 1
fi

kubectl create namespace employee-app --dry-run=client -o yaml | kubectl apply -f -
if ! kubectl -n employee-app get secret employee-db-secret >/dev/null 2>&1; then
  admin_password="$(openssl rand -base64 36 | tr -d '\n')"
  app_password="$(openssl rand -base64 36 | tr -d '\n')"
  {
    printf 'POSTGRES_PASSWORD=%s\n' "${admin_password}"
    printf 'DB_PASSWORD=%s\n' "${app_password}"
  } | kubectl -n employee-app create secret generic employee-db-secret \
    --from-env-file=/dev/stdin --dry-run=client -o yaml | kubectl apply -f -
  unset admin_password app_password
  echo "Created employee-db-secret in employee-app. The credential was not written to disk or Git."
else
  echo "Keeping the existing employee-db-secret unchanged."
fi
for secret_key in POSTGRES_PASSWORD DB_PASSWORD; do
  if ! kubectl -n employee-app get secret employee-db-secret \
    -o "jsonpath={.data.${secret_key}}" | grep -q .; then
    echo "employee-db-secret is missing required key ${secret_key}; repair it using your approved secret-management process." >&2
    exit 1
  fi
done

export GIT_REPO_URL="${repo_url}"
envsubst '${GIT_REPO_URL}' < "${ROOT}/argocd/employee-app.yaml" | kubectl apply -f -
echo "Argo CD Application submitted for ${repo_url} (KIND cluster ${cluster})."
echo "Wait for synchronization and inspect with: kubectl -n argocd get applications.argoproj.io employee-management"
