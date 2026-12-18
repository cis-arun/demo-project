#!/usr/bin/env bash
set -euo pipefail

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Required command is missing: $1" >&2
    exit 1
  fi
}

detect_kind_cluster() {
  local context clusters cluster
  context="$(kubectl config current-context)"
  clusters="$(kind get clusters)"
  echo "Current Kubernetes context: ${context}" >&2
  echo "Available KIND clusters:" >&2
  if [[ -n "${clusters}" ]]; then printf '%s\n' "${clusters}" >&2; else echo "(none)" >&2; fi

  if [[ "${context}" == kind-* ]]; then
    cluster="${context#kind-}"
    if printf '%s\n' "${clusters}" | grep -Fxq "${cluster}"; then
      printf '%s\n' "${cluster}"
      return
    fi
  fi

  echo "The current context does not identify an existing KIND cluster. Select its kind-<cluster> context; no cluster will be created." >&2
  exit 1
}
