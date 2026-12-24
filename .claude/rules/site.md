---
paths:
  - 'src/**'
  - 'e2e/**'
  - 'public/**'
---

# Site

Read `docs/architecture.md` for the section you touch, and `docs/design-charter.md` for anything visual.

- Colours, sizes, spacing and radii come from the published `@paulperigault/*` tokens. A missing colour is added to the design
  system, in both modes, not here. `npm run guard` refuses what the charter forbids; it does not see section numbers, tag pills
  or `dark:` classes, which are forbidden too.
- Repeated markup becomes a primitive of `src/components/ui/` (`docs/ui.md`).
- Never add `'unsafe-inline'` or `'unsafe-eval'` to the CSP. An inline script is allowed by its hash
  (`Astro.csp.insertScriptHash`); the WebAssembly and contact form exceptions are per page and set in the page frontmatter.
- `SeoHead.astro` is the only place that writes SEO tags. A new indexable route declares its sources in
  `scripts/lib/sitemap-lastmod.mjs`, or the build fails.
- Never block an AI crawler. `robots.txt`, `llms.txt`, the Markdown profiles, `security.txt` and the OG images are generated:
  change the generator. The JSON-LD repeats only what the page says.
- An intended change of logo or favicon goes through the `update-favicon` skill and updates the fingerprints in the same PR.
- The limits of `src/config/contact.ts` equal those of `worker/src/limits.ts`.
