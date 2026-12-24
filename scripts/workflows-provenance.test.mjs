// Déploiement : rien ne part vers Cloudflare sans une provenance signée par un autre job, puis vérifiée.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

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
    const verify = pages.indexOf('gh attestation verify SHA256SUMS');
    expect(verify).toBeGreaterThan(pages.indexOf('actions/download-artifact@'));
    expect(verify).toBeLessThan(pages.indexOf('wrangler pages deploy'));
    expect(pages).toContain('--source-ref "$GITHUB_REF" --source-digest "$GITHUB_SHA"');
    expect(pages).toContain('/.github/workflows/deploy.yml"');
    expect(pages).not.toMatch(/id-token: write|attestations: write|continue-on-error: true\n +env/);
  });

  it('porte sur les mêmes empreintes à la signature et à la vérification', () => {
    expect(digestOf(signing)).toBeTruthy();
    expect(digestOf(pages)).toBe(digestOf(signing));
  });
});
