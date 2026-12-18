# Employee Management

A production-style, local-first three-tier employee management application
for an existing Kubernetes KIND cluster, deployed from Git by Argo CD.

## Overview

- **Frontend:** Responsive React application served by non-root NGINX. Includes
  employee search, dashboard total, employee details, and create/edit/delete.
- **Backend:** Node.js 22 + Express REST API with Zod input validation,
  centralized errors, structured request logging, health/readiness endpoints,
  and PostgreSQL migrations.
- **Database:** PostgreSQL 16 StatefulSet, internal headless Service, and a
  persistent 2 GiB PVC.
- **GitOps:** Kustomize KIND overlay and Argo CD Application with automated
  sync, prune, self-heal, and namespace creation.

## Three-tier architecture

```mermaid
flowchart LR
  User["Browser"] -->|"http://employee.local"| Ingress["NGINX Ingress"]
  Ingress --> Frontend["React SPA + NGINX"]
  Frontend -->|"/api/* via employee-backend DNS"| Backend["Express API (2 replicas)"]
  Backend -->|"employee-postgres:5432"| DB["PostgreSQL StatefulSet"]
  DB --> PVC["PersistentVolumeClaim"]
  GitHub["GitHub repository"] --> ArgoCD["Argo CD"]
  ArgoCD --> K8s["Kubernetes / Kustomize"]
```

Browser API requests use `http://employee.local/api/...`; frontend NGINX
proxies them internally to the backend Service. PostgreSQL is not exposed
outside the cluster. See [docs/architecture.md](docs/architecture.md) for
security boundaries and design details.

## Technology stack

React 18, Vite, NGINX, Node.js 22, Express 4, Zod, PostgreSQL 16, Docker,
Kubernetes, KIND, Kustomize, Argo CD, GitHub Actions.

## Repository structure

```text
frontend/                 React UI, NGINX config, Dockerfile
backend/src/              API routes, controller, service, model, config, middleware
backend/migrations/       Versioned SQL migration
database/init.sql         Optional PostgreSQL bootstrap SQL
kubernetes/base/          Namespace, ConfigMaps, workloads, Services, PVC, Ingress, policies
kubernetes/overlays/kind/ KIND image tags and deployment overlay
argocd/                   Argo CD Application manifest
scripts/                  Build/load/deploy/verify helpers for Ubuntu KIND
docs/                     Architecture and operations guide
.github/workflows/        CI build/test workflow
```

## Prerequisites

For development: Node.js 22/npm. For deployment, run commands from an Ubuntu
host with Docker, `kubectl`, KIND, Bash, `openssl`, and `envsubst`. The
Kubernetes current context must point to an existing KIND cluster. Argo CD
must already be running in namespace `argocd`; an NGINX ingress class named
`nginx` and a default StorageClass must exist. This project intentionally
does not create clusters or install Argo CD, ingress, or storage components.

## Develop and validate locally

```bash
cd frontend
npm ci
npm run build

cd ../backend
npm ci
npm test
```

To run the backend locally, set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and
`DB_PASSWORD` in your shell to point to a PostgreSQL instance; never commit
actual credentials. Then run `npm run migrate` and `npm start` in `backend`.
Run the frontend with `npm run dev` in `frontend`; Vite proxies `/api` to
`localhost:3000`.

## Docker build and KIND image loading

From the project root on the KIND host:

```bash
bash scripts/build-images.sh
bash scripts/load-images.sh
```

Images are `employee-frontend:1.0` and `employee-backend:1.0`. The manifests
use `imagePullPolicy: IfNotPresent`; no external registry is required for the
local KIND flow. To rebuild/load and restart app pods after code-only changes:

```bash
bash scripts/rebuild-kind.sh
```

## GitHub and Argo CD deployment

1. Create an empty GitHub repository and push this project to its `main`
   branch. For a new local repository:

   ```bash
   git init
   git add .
   git commit -m "Initial employee management application"
   git branch -M main
   git remote add origin https://github.com/YOUR_ORG/employee-management.git
   git push -u origin main
   ```

   If this workspace is already a repository, inspect its status/remotes and
   keep them; do not overwrite existing configuration.
2. Verify Argo CD is already installed and the cluster is ready:

   ```bash
   kubectl config current-context
   kind get clusters
   kubectl get nodes -o wide
   kubectl -n argocd get deployments,pods
   kubectl get storageclass
   kubectl get ingressclass
   ```
3. Build and load images as described above, then deploy the GitOps
   Application using the real repository URL:

   ```bash
   GIT_REPO_URL=https://github.com/YOUR_ORG/employee-management.git bash scripts/deploy.sh
   ```

   The script dynamically verifies the current `kind-<cluster>` context,
   checks Argo CD and default storage, creates the application namespace and a
   random `employee-db-secret` if absent, then submits
   [argocd/employee-app.yaml](argocd/employee-app.yaml) to the existing Argo CD.
   The secret is never written to Git or a local file and is preserved on
   subsequent runs. The script does not install or replace cluster components.
4. Inspect the Application and workloads:

   ```bash
   kubectl -n argocd get application employee-management
   kubectl -n argocd describe application employee-management
   kubectl -n employee-app get deployments,pods,services,ingress,pvc,statefulsets -o wide
   bash scripts/verify.sh
   ```

For a private GitHub repository, connect the repository in the existing Argo
CD UI (**Settings → Repositories**) using a read-only fine-grained PAT or a
dedicated SSH deploy key. Do not commit credentials or put them in the
Application manifest. Keep repository credentials in Argo CD's Secret store
with restricted RBAC, or use an approved managed secret integration.

## Access and verify

Add `employee.local` to the hosts file of the browser machine, mapping it to
the reachable KIND host/ingress address. Use `127.0.0.1 employee.local` only
when the existing KIND setup maps host port 80 to the ingress. Remote clients
need a reachable server address and an ingress endpoint already exposed by
the cluster.

- UI: [http://employee.local](http://employee.local)
- API: [http://employee.local/api/employees](http://employee.local/api/employees)

```bash
curl -i http://employee.local/
curl -i http://employee.local/api/employees
```

Use the UI to add, search, inspect, edit, and remove employee records. More
deployment steps, end-to-end POST verification, monitoring, troubleshooting,
and cleanup instructions are in [docs/deployment.md](docs/deployment.md).

## GitOps and CI workflow

The included GitHub Actions workflow builds the UI, tests the API, and builds
container images, without pushing to a registry. For local KIND, build and
load images into the existing cluster; update the Kustomize image tags in Git
when selecting a new version. Argo CD watches the configured Git repository
and syncs committed manifests; Kubernetes rolls out changed deployments.

Git manifests are the desired state. Manual `kubectl apply` of app resources
can create drift and Argo CD self-heal may revert it. The generated database
Secret is deliberately an external bootstrap prerequisite rather than a
plaintext Git resource. For production GitOps, integrate External Secrets
Operator or SOPS with a managed secret store and enable Kubernetes encryption
at rest. This example does not include app authentication; keep it on a
trusted local network until identity, authorization, and audit controls are
implemented.

## Troubleshooting and cleanup

```bash
kubectl -n employee-app get pods
kubectl -n employee-app describe pod <pod-name>
kubectl -n employee-app logs deployment/employee-backend
kubectl -n employee-app logs statefulset/employee-postgres
kubectl -n argocd describe application employee-management
kubectl -n employee-app describe pvc employee-postgres-data
```

For ImagePullBackOff, CrashLoopBackOff, Pending PVC, DB connectivity, ingress
404, Argo CD OutOfSync/SyncFailed, and API errors, follow
[docs/deployment.md](docs/deployment.md#troubleshooting).

Removing the Argo CD Application with pruning can delete the PVC and database
data. Back up data and deliberately review finalizer/prune behavior before
cleanup. Remove only project resources; do not delete the KIND cluster or
unrelated namespaces.
