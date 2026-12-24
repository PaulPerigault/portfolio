# CLAUDE.md

Portfolio of Paul Perigault (paulperigault.fr): static Astro site in French and English, a contact Worker (`worker/`) and
its infrastructure (`infra/`, OpenTofu). How it is built and why: `docs/architecture.md` and `docs/adr/`. Read the section
of the area you are about to change, not the whole file. `.claude/rules/` loads the rules of an area when you open its files.

## Commands

`npm run verify` is the check to pass before a push (the `pre-push` hook runs it too). It covers guard, lint, format,
types, unit tests, build and the Worker. It does not run the browser tests: `npm run e2e` needs `npm run build` first, and
the contact form specs need a build with `PUBLIC_TURNSTILE_SITEKEY` (Cloudflare's test key `1x00000000000000000000AA`).

- `npm ci` in `worker/` once, or `npm run verify:worker` fails.
- `npm run check:links` and `npm run bench` need the native binaries lychee and hyperfine (`docs/tooling.md`).
- `npm run test:visual:update` regenerates the visual references in the CI Playwright image (Docker, build first).
- `npm run check:live` reads the production site.
- `astro preview` turns itself into a daemon when it detects an AI agent: use `scripts/serve-dist.mjs`.
- A user-level `~/.npmrc` may set `legacy-peer-deps=true` or another registry, which breaks the lockfile. For any npm command
  that touches it: `--registry https://registry.npmjs.org/ --legacy-peer-deps=false`.

## Code

- Independent bricks: one responsibility per file, component or OpenTofu module, dependencies injected (`fetch`, env, clock),
  no global state, no abstraction without a second real use. The Worker, the form and each module keep their own tests, config
  and README, and can be removed without touching the others. A non-obvious decision goes into an ADR.
- The size, complexity, layer, design and unused-code limits are enforced by `npm run guard` and ESLint. When one fails, split
  or fix the code: a limit is never raised and a check never weakened to pass. A new folder under `src/` needs a layer in
  `scripts/lib/layers.mjs`.
- Every feature ships at least one Playwright test, in FR and EN when it applies, listed in `docs/test-matrix.md`. Logic gets
  Vitest tests. axe stays at zero violations. Select by role or accessible name; `data-*` is for behaviour only.
- `PascalCase.astro` with a typed `interface Props`, no business logic in templates. Never use `import()` with a template literal
  in `src/`: the layer check cannot read it.
- Git commands run from a script or a test strip the inherited `GIT_*` variables (`scripts/lib/git-env.mjs`), or they write into
  the real repository from a hook.
- Everything works without JavaScript; scripts only enhance. Effect runs at build time only, and `runBuild` is its only bridge
  to promises.
- `src/config/site.ts` is the only place for identity, URLs and contact details, `src/content/{fr,en}/` for content. Both
  languages keep the same ids, dates and keys, and the English is really translated.

## Public text

- Facts from the content data, concrete sentences, no filler. Company, school and personal work stay separate. Name, role,
  employer and school are the same everywhere (site, JSON-LD, llms, Markdown, OG images).
- The CV is never stored here: `SITE.cv` points to the releases of `cv-latex`. No phone number, no postal address.
- No cookie, no analytics, nothing third-party when a page opens. The contact form is the only exception. A tracker, form or
  third-party resource first updates `legal.json`, the CSP and `docs/compliance.md`.

## Git workflow

- `develop` is the default branch, `main` is production: a push to it deploys. Both take pull requests only, with `ci` and
  `commitlint` green.
- Issue first, then a branch `feat|fix|chore|docs|ci|test/<issue-n°>-<slug>` from `develop`, then a PR into `develop` with
  `Closes #n`, following `.github/PULL_REQUEST_TEMPLATE.md`. An epic uses `feat/<epic>`: its issues branch from it and are
  squash-merged into it, then one PR brings it to `develop`. An issue carries context, acceptance criteria and a test plan. The `portfolio-lot` skill has the procedure.
- Conventional Commits, lower-case subject of at most 72 characters, no tool signature. They drive release-please: never edit
  a generated changelog entry by hand, and keep its manifest in sync with the latest tag.

**Working rules for the assistant:**

- End to end by default: create the issue, the branch and the PR into `develop`, wait for `ci` and `commitlint`, squash-merge
  with `--delete-branch`, then `git switch develop && git pull` and clear `tmp/`. Stop, and say so, only when the PR needs an
  owner action first, targets another branch, has a check red for a cause you cannot fix, or would need to bypass a protection.
- Merge only PRs into `develop`, with the PR number written literally (the `guard-pr-merge` hook reads the real base). Every
  merge into `main`, release-please included, and every issue PR into an epic branch, is the owner's.
- Stage files by name, never `git add -A` or `git add .`: `tmp/` and local files sit next to the code.
- `npm ci` only. `npm install` is for a PR dedicated to dependencies.
- Never merge locally into `develop` or `main`.
- Every session handles the open Dependabot PRs after its own work, in separate PRs (see
  `.claude/rules/dependencies.md`). One that stays impossible is left open, with its cause in the journal.
- No comment on issues or PRs unless asked. Commit no skill artefact such as `docs/superpowers/`. Worktrees go in
  `.claude/worktrees/`.
- Owner only, listed in an issue labelled `owner` and never performed: any OpenTofu `apply` or destroy, direct `tofu` or
  `wrangler`, `npm run infra:identity-push`, secrets and tokens, the deploy scripts, `npm publish` (`--dry-run` included, use
  `npm pack --dry-run`), dashboards, repository settings, and any write to `~/.npmrc` or `~/.claude/settings.json`. The assistant
  runs `infra:*` in `init`, `plan`, `fmt` and `validate` only.
- `.claude/settings.json` and its hooks enforce most of this. Changing them needs the owner's explicit authorisation, and only
  to tighten them. A refusal is a stop.

## Documentation

`scripts/check-docs.mjs` fails on a documented script, path or link that does not exist. A structural change updates
`docs/architecture.md` in the same PR; this file changes only when a rule does.
