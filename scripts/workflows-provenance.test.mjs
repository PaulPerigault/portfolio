// Déploiement : rien ne part vers Cloudflare sans une provenance signée par un autre job, puis vérifiée.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// L'étape entière, espaces réduits : une commande commentée, un `|| true` ou une option retirée échoue.
const VERIFY = [
  'name: Vérifier la provenance env: GH_TOKEN: ${{ github.token }} run: |',
  'case "$GITHUB_REF" in refs/heads/main | refs/heads/develop) ;; *) exit 1 ;; esac',
  '(cd dist && find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum) > SHA256SUMS',
  'gh attestation verify SHA256SUMS --repo PaulPerigault/portfolio \\',
  '--signer-workflow "PaulPerigault/portfolio/.github/workflows/deploy.yml" \\',
  '--source-ref "$GITHUB_REF" --source-digest "$GITHUB_SHA" --deny-self-hosted-runners',
].join(' ');

describe('provenance du site déployé (#505)', () => {
  const deploy = readFileSync('.github/workflows/deploy.yml', 'utf8');
  const [signing, rest = ''] = (deploy.split(/^ {2}provenance:\n/m)[1] ?? '').split(/^ {2}e2e:\n/m);
  const pages = rest.split(/^ {2}pages:\n/m)[1] ?? '';
  const DIGEST = /run: .*sha256sum\) > SHA256SUMS|^ +\(cd dist .*sha256sum\) > SHA256SUMS/m;
  const digestOf = (job) => DIGEST.exec(job)?.[0].replace(/^ *(?:run: )?/, '');

  it('est signée avant les tests, sans jeton Cloudflare ni code du dépôt', () => {
    expect(signing).toContain('needs: build\n');
    expect(signing).toMatch(/actions\/attest-build-provenance@[0-9a-f]{40} # v\d/);
    expect(signing).toMatch(/subject-path: \|\n +SHA256SUMS\n +dist\/\*\*\n/);
    expect(signing).not.toMatch(/secrets\.|actions\/checkout/);
    expect(rest).toMatch(/^ {4}needs: provenance\n/);
  });

  it('est vérifiée avant l’envoi, par un job qui ne peut pas signer', () => {
    const steps = pages.split(/^ {6}- /m);
    const at = (start) => steps.findIndex((step) => step.startsWith(start));
    const verify = at('name: Vérifier la provenance');
    expect(verify).toBeGreaterThan(at('uses: actions/download-artifact@'));
    expect(at('name: Envoi en production')).toBe(verify + 1);
    expect(steps[verify].replace(/\s+/g, ' ').trim()).toBe(VERIFY);
    // Ni l'étape ni l'envoi ne peuvent être sautés ou tolérés en échec.
    expect(steps[verify] + steps[verify + 1]).not.toMatch(/^ +(?:if|continue-on-error):/m);
    expect(pages).not.toMatch(/id-token: write|attestations: write/);
  });

  it('porte sur les mêmes empreintes à la signature et à la vérification', () => {
    expect(digestOf(signing)).toBeTruthy();
    expect(digestOf(pages)).toBe(digestOf(signing));
  });

  it('part de paquets dont la signature est vérifiée avant le build', () => {
    const build = readFileSync('.github/workflows/build.yml', 'utf8');
    expect(build).toMatch(
      /^ +- run: npm ci\n(?: +#.*\n)* +- run: npm audit signatures\n +- run: npm run build\n/m,
    );
  });
});
