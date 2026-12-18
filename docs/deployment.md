# Deployment and operations

Run the commands below from the repository root on the Ubuntu machine that has
the KIND cluster. The project scripts never create a cluster or reinstall
Argo CD.

## Prerequisites and preflight

Required: Bash, Docker, `kubectl`, `kind`, `openssl`, `envsubst`, and an
existing Kubernetes context for the target KIND cluster. Install/configure
these tools through your organization's approved package sources.

```bash
kubectl config current-context
kind get clusters
kubectl version
kubectl get nodes -o wide
kubectl get namespace argocd
kubectl -n argocd get deployments,pods
kubectl get storageclass
kubectl get ingressclass
```

The selected context must be `kind-<existing-cluster-name>`. A default
StorageClass must exist for the database PVC. The ingress class named `nginx`
must already be installed and reachable from the host/client. If either
prerequisite is missing, stop and configure the existing cluster; the project
does not install a cluster, storage provisioner, ingress controller, or Argo CD
automatically.

## Build and load the local KIND images

```bash
bash scripts/build-images.sh
bash scripts/load-images.sh
```

Expected: Docker has `employee-frontend:1.0` and `employee-backend:1.0`, and
`kind load docker-image` reports both images loaded into the cluster selected
by the current `kind-...` context. This does not push images to a registry.

## GitHub and Argo CD

1. Create an empty GitHub repository (for example
   `https://github.com/YOUR_ORG/employee-management.git`).
2. From a developer checkout, initialize Git if needed, commit the project,
   configure the GitHub remote, and push the `main` branch:

   ```bash
   git init
   git add .
   git commit -m "Initial employee management application"
   git branch -M main
   git remote add origin https://github.com/YOUR_ORG/employee-management.git
   git push -u origin main
   ```

   If this directory is already a Git repository, do not repeat `git init` or
   replace an existing remote; inspect `git status` and `git remote -v` first.
3. Confirm the pushed repository includes `kubernetes/overlays/kind` and the
   image tags `1.0` match the locally built images.
4. On the KIND host, run the deployment script with the actual repository URL:

   ```bash
   GIT_REPO_URL=https://github.com/YOUR_ORG/employee-management.git bash scripts/deploy.sh
   ```

   The script checks the current context, available KIND clusters, node
   versions/status, Argo CD server, and default StorageClass. It creates
   `employee-app` if needed and generates `employee-db-secret` once. Re-runs
   preserve the existing database Secret. It then applies the Argo CD
   Application manifest with the supplied repository URL. No cluster is
   created and no Argo CD components are installed.
5. Check synchronization and health:

   ```bash
   kubectl -n argocd get application employee-management
   kubectl -n argocd describe application employee-management
   kubectl -n employee-app get deployments,pods,services,ingress,pvc,statefulsets
   kubectl -n employee-app wait --for=condition=Ready pod \
     -l app.kubernetes.io/name=employee-frontend --timeout=180s
   kubectl -n employee-app wait --for=condition=Ready pod \
     -l app.kubernetes.io/name=employee-backend --timeout=180s
   kubectl -n employee-app rollout status statefulset/employee-postgres --timeout=240s
   ```

For a private repository, connect it in the existing Argo CD UI under
**Settings → Repositories** using HTTPS and a narrowly scoped, read-only
GitHub fine-grained token, or use SSH with a dedicated deploy key. Never put
the token/private key in this repository, Application YAML, command-line
arguments saved in shell history, or a ConfigMap. Keep Argo CD repository
credentials in its managed Kubernetes Secret store, restrict access to the
`argocd` namespace, and prefer an organization-approved secret manager. The
Argo CD Application source URL must match the connected repository URL.

## Access the application

The ingress host is `employee.local`. Add a hosts-file entry on the machine
that runs the browser:

```text
<KIND-host-or-ingress-IP> employee.local
```

For a browser on the Ubuntu KIND host, use `127.0.0.1 employee.local` only if
the existing KIND/ingress setup maps host port 80 to the ingress controller.
For a remote client, use the Ubuntu host's reachable address only when the
existing ingress setup exposes port 80 there. Do not assume KIND has host port
mappings; inspect the cluster's existing setup and ingress Service first.

- Frontend: `http://employee.local`
- API list: `http://employee.local/api/employees`
- Liveness: `http://employee.local/` (frontend); backend `/health` is
  cluster-internal behind the frontend proxy.

Quick end-to-end check:

```bash
curl -i http://employee.local/
curl -i http://employee.local/api/employees
curl -i -X POST http://employee.local/api/employees \
  -H 'Content-Type: application/json' \
  -d '{"name":"Taylor Example","email":"taylor@example.test","department":"Engineering","designation":"Engineer","salary":85000}'
curl -i http://employee.local/api/employees
```

The API list should return JSON; POST should return HTTP 201 and a generated
employee ID. Use the UI to edit, search, view, and delete records.

## Local code iteration

After changing source code, rebuild/load and restart the local deployments:

```bash
bash scripts/rebuild-kind.sh
```

This helper intentionally restarts only the two application Deployments so
`IfNotPresent` pods use the newly loaded local `:1.0` images. It does not change
Git manifests and is a local development convenience, not the production
release mechanism.

## GitOps release workflow

1. Change and test application source.
2. Build versioned images. For local KIND, load the images with
   `scripts/rebuild-kind.sh`; for a remote cluster, publish immutable image
   tags to an approved registry and configure image-pull credentials securely.
3. Update the image tags in `kubernetes/overlays/kind/kustomization.yaml` to
   the exact images available to the target cluster.
4. Commit and push source plus manifests to GitHub.
5. Argo CD observes the desired-state change and synchronizes it. Automated
   sync, pruning, and self-healing are enabled.
6. Kubernetes performs a Deployment rolling update; verify rollout and
   readiness before declaring success.

For local KIND, image contents are not stored in Git: rebuild/load them, then
restart Deployments as above. For registry-backed clusters, use immutable
tags and update the Kustomize image tags in Git. `kubectl apply` is useful for
diagnostics or bootstrap, but manually applying application manifests bypasses
the Git source of truth and can be reverted by Argo CD self-heal. The only
application bootstrap outside Argo CD here is the cluster-generated database
Secret, intentionally held outside Git.

The included GitHub Actions workflow runs frontend build, backend tests, and
container builds. It does not push images to a registry or change manifests;
local KIND images stay local. Add a registry publishing/image-update workflow
only after choosing a registry and setting up least-privilege credentials.

## Monitoring commands

```bash
kubectl get nodes -o wide
kubectl get namespaces
kubectl -n employee-app get deployments,pods,services,ingress,pvc,statefulsets -o wide
kubectl -n employee-app describe ingress employee-app
kubectl -n employee-app describe pvc employee-postgres-data
kubectl -n argocd get applications.argoproj.io
kubectl -n argocd describe application employee-management
kubectl -n employee-app logs deployment/employee-frontend
kubectl -n employee-app logs deployment/employee-backend
kubectl -n employee-app logs statefulset/employee-postgres
kubectl -n employee-app logs deployment/employee-backend --previous
bash scripts/verify.sh
```

## Troubleshooting

- **ImagePullBackOff:** Check `kubectl -n employee-app describe pod <pod>`.
  Confirm image tags match Kustomize and are loaded into the currently selected
  KIND cluster (`bash scripts/load-images.sh`). A private/remote cluster needs
  a registry and an image-pull Secret instead.
- **CrashLoopBackOff:** Inspect current and previous logs and pod events. For
  backend, check DB Secret keys, PostgreSQL readiness, migrations, and
  `DB_HOST=employee-postgres`. For frontend, check NGINX ConfigMap mount and
  container security-context events.
- **PVC Pending:** `kubectl describe pvc employee-postgres-data` and
  `kubectl get storageclass`. A default provisioner is required. Install or
  configure an approved KIND local storage provisioner separately; this
  project will not silently change cluster storage.
- **Database connection failure:** Check Postgres pod logs/readiness, endpoints
  (`kubectl -n employee-app get endpoints employee-postgres`), Secret key
  existence (do not print its value), and backend logs. If a database Secret
  was rotated, PostgreSQL's stored password and the Secret may no longer
  match; perform a planned database credential rotation rather than deleting
  the PVC.
- **Ingress 404 / connection refused:** Check `kubectl get ingressclass`,
  ingress-controller pods/services, `kubectl describe ingress`, the
  `employee.local` hosts entry, host port mappings, and frontend service
  endpoints. The ingress rule expects class `nginx`.
- **Argo CD OutOfSync:** Check Application source URL, branch `main`, path
  `kubernetes/overlays/kind`, and repo credentials. Compare live and desired
  manifests in the Argo CD UI; do not repeatedly apply live changes.
- **Argo CD SyncFailed:** Read `kubectl -n argocd describe application
  employee-management` and Argo repo-server/controller logs. Common causes are
  inaccessible Git, invalid Kustomize YAML, missing StorageClass, or absent
  pre-created `employee-db-secret`.
- **Backend API errors:** Check browser Network/Console, frontend NGINX config,
  API deployment logs/readiness, and NetworkPolicy enforcement. The application
  currently has no auth layer; don't expose it publicly.

## Cleanup

Deleting the Argo CD Application with prune enabled removes its managed
resources, including the PVC, and can destroy database data. Take a backup
first. To stop GitOps management, remove/disable the Application from Argo CD
after deciding whether its finalizer/prune behavior is appropriate. To remove
the database data, explicitly delete PVC `employee-postgres-data` only after a
backup and confirmation. Do not delete the whole KIND cluster or unrelated
namespaces/resources as part of application cleanup.
