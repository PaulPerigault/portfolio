# paulperigault.fr

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/PaulPerigault/portfolio/badge)](https://scorecard.dev/viewer/?uri=github.com/PaulPerigault/portfolio)

Portfolio personnel de Paul Perigault, apprenti DevOps et élève-ingénieur ESIEA.

## Stack

- Astro 7 (site statique, zéro JS par défaut) · TypeScript strictest
- Tailwind CSS v4
- Effect (logique de données au build)
- Vitest · Playwright (e2e)
- GitHub Actions · Lighthouse CI · CodeQL · Dependabot
- Cloudflare Pages (ADR-0008) · OpenTofu (Cloudflare, GitHub, OVH en IaC)
- Design system : [`PaulPerigault/design-system`](https://github.com/PaulPerigault/design-system) (paquets `@paulperigault/*`)

## Lancer en local

    nvm use        # Node 24
    npm ci
    npm run dev

## Qualité et tests

    npm run verify   # lint + format + types + unitaires + build
    npm run build && npm run e2e

## Architecture

    src/
      domain/          # modèles Effect Schema + erreurs typées (pur)
      services/        # services Effect : contenu, GitHub, projets, runtime
      lib/             # fonctions pures : i18n, dates, SEO, JSON-LD, llms, robots…
      components/
        ui/            # primitives du portfolio ; composants @paulperigault/astro : docs/ui.md
        layout/        # navbar, menu mobile, footer, SeoHead
        sections/      # hero, à propos, compétences, projets…
      layouts/ pages/  # BaseLayout ; /fr/, /en/, .md, robots, llms, 404
      content/{fr,en}/ # contenu bilingue validé au build
      scripts/         # scripts client minuscules (menu, thème, langue)
      styles/          # entrée Tailwind (jetons et feuilles de @paulperigault/*)
    e2e/               # tests Playwright (matrice : docs/test-matrix.md)
    scripts/           # garde-fous, serveur e2e, IndexNow, génération OG
    docs/              # ui, charte de design, matrice de tests, GEO, ADR

Détails, conventions et règles : `CLAUDE.md`. Décisions : `docs/adr/`.

## CI/CD

Le site est construit **une seule fois** (`build.yml`) ; cet artefact est testé (e2e, Lighthouse) puis déployé tel quel.

| Workflow | Déclencheur | Action |
|---|---|---|
| ci.yml | PR | commitlint, guard/lint/types/tests, build, e2e, Lighthouse strict, zizmor, OpenTofu ; check requis `ci` |
| deploy.yml | push main + chaque lundi | build → provenance SLSA → e2e → provenance vérifiée → Cloudflare Pages → IndexNow |
| browsers.yml | chaque dimanche | e2e Chromium + Firefox + WebKit |
| code-scan.yml | PR (check requis), push, hebdo | CodeQL + gitleaks |
| security.yml | PR + hebdo | npm audit + SBOM |
| release.yml | push main | CHANGELOG + tag semver |

## Hébergement Cloudflare

Module OpenTofu `infra/modules/pages-site` et en-têtes `public/_headers` ; procédure de bascule : `docs/runbook-cloudflare.md`.

## Licence

Le code, `docs/` et `ROADMAP.md` sont sous licence MIT : voir [LICENSE](LICENSE). Les contenus personnels (textes,
photo, CV, images) restent tous droits réservés : voir [CONTENT-LICENSE.md](CONTENT-LICENSE.md).
