# Developer setup and publication handoff

## Start here

Read `AGENTS.md`, `docs/HANDOFF.md`, `docs/LIVE-STATUS.md`, then
`docs/INDEX.md`. The product is ApnaCee; internal package/namespace names
remain `apnacity`. Do not bulk-rename those identifiers.

## Credentials — never commit

Owner-local credentials belong outside the repository at
`/Users/D073341/work/homelab/hypercom-cred` (directory mode 700, files 600).
Other developers must obtain their own authorized credentials through a private
channel; that absolute directory is not a portable dependency.

The private directory contains preserved copies of the current local environment,
bootstrap environment and access guide. Do not upload it, `.env`, bootstrap runtime
environment, kubeconfigs, SSH keys, Cloudflare tokens or copied credentials.
Example environment files must contain placeholders only. Do not copy examples
over a live Kubernetes Secret.

## Local development

1. Install the Node/pnpm versions compatible with the repository manifests.
2. Run `pnpm install --frozen-lockfile` from the repository root.
3. Configure local environment from `.env.example` using private credentials.
4. Provision local PostgreSQL/PostGIS and Redis as described in `DEVELOPMENT.md`.
5. Run `pnpm --filter @apnacity/db generate` and apply migrations to your own DB.
6. Use individual app `dev` scripts; seller routes have basePath `/seller`.

## Checks

Run app typechecks and targeted Vitest suites. Database suites require an explicit
authorized DATABASE_URL and create fixtures; never target a database casually.
Record test results honestly. See LIVE-STATUS for what was actually deployed;
new local edits do not automatically become live.

## Publishing safely

Review the entire dirty tree before staging. Scan candidate contents, not just
filenames: earlier versions include demo passwords in source/docs and development
manifests. Remove/migrate credential values before upload. Public history may
already contain old credentials: rotate them; a new commit does not erase history.
Do not force-push or rewrite history without explicit authorization.

Publication is prepared on a clean branch based on remote main, without importing
the local branch's 28 historical commits. Jenkins requires secret-text credential
`hyperecom-database-url`; deployment requires private `ENV_FILE`. PostgreSQL/MinIO
manifests require `POSTGRES_PASSWORD` / `MINIO_ROOT_PASSWORD` in `apnacity-env`.
These publication changes have not been applied to the running cluster.
