---
paths:
  - '.github/**'
---

# Workflows

Read `docs/architecture.md`, section « CI/CD ».

- The site is built once and the same artifact is tested and deployed. Keep `include-hidden-files: true` on it.
- Required checks stay `ci` and `commitlint`. Actions are pinned by SHA with the exact tag in the comment, permissions are the
  least needed, `npm ci` only, no unpinned tool. `scripts/workflows.test.mjs` asserts them.
- A new third-party action is also listed in `infra/github/actions-permissions.tf`.
- Schedules run from `develop`, the default branch, hence `ref: main` in `deploy.yml`.
- The auto-merge job checks the author and head repository of the PR, never `github.actor`.
