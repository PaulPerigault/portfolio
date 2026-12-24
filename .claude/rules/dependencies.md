---
paths:
  - 'package.json'
  - 'package-lock.json'
  - 'worker/package.json'
  - 'worker/package-lock.json'
  - '.github/dependabot.yml'
---

# Dependencies and Dependabot

- Exact versions. Node and npm come from `.nvmrc` and `package.json`.
- For a Dependabot PR: read the changelog of a major, fix a breakage by a commit on its branch (no comment), update the branch
  from `develop` if needed, merge once `ci` and `commitlint` are green.
- Dependabot sometimes writes a lockfile that `npm ci` rejects (`Missing: @emnapi/core`): regenerate it from the lockfile of
  `develop` with `npm install --legacy-peer-deps=false`.
- A Playwright bump also moves the image of the `visual` job, pinned by digest in `scripts/lib/visual-image.mjs` and
  `.github/workflows/ci.yml`.
- The `opentofu` ecosystem is never auto-merged: read the changelog, update the lock, plan.
