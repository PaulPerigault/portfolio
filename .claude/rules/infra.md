---
paths:
  - 'infra/**'
  - 'scripts/infra-*.mjs'
  - 'scripts/lib/infra-*.mjs'
  - 'scripts/lib/tf-*.mjs'
  - 'worker/wrangler.toml'
---

# Infrastructure

Read `docs/architecture.md`, section « Infrastructure », and the README of the brick (`infra/README.md`).

- The assistant writes, formats, validates and plans through the `infra:*` npm scripts. The owner applies a saved, reviewed plan. CI
  never applies.
- Never run `tofu show`, `state show`, `state pull`, `console` or a bare or JSON `output`: they print secrets.
- A plan that deletes or replaces a resource is refused unless the address is in the `allowed-destroys.txt` of the brick,
  added by the PR of that step and emptied by the next one.
- Existing resources are imported, never recreated. One ruleset per phase and per zone.
- Switch variables (`fr_dnssec`, `fr_site_host`) change by PR, never with `-var`.
- OpenTofu owns the service, domain and widget; Wrangler owns the Worker code and its secrets, which never enter the state.
- One module per service (`infra/modules/`), each with its `tofu test` in `infra/tests/`.
