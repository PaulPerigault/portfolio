import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name) => readFileSync(`.github/workflows/${name}`, 'utf8');
const ci = read('ci.yml');
const security = read('security.yml');

const job = (text, name) =>
  text.split(new RegExp(`^ {2}${name}:\\n`, 'm'))[1]?.split(/^ {2}(?=\S)/m)[0] ?? '';

describe('contrôles de sécurité bloquants (security.yml appelé par ci.yml)', () => {
  it('fait dépendre le check requis `ci` du job `security`', () => {
    expect(job(ci, 'ci')).toMatch(/^ {4}needs: \[[^\]]*\bsecurity\b[^\]]*\]/m);
  });

  it('appelle security.yml en mode bloquant sur les pull requests', () => {
    const call = job(ci, 'security');
    expect(call).toContain("if: github.event_name == 'pull_request'");
    expect(call).toContain('uses: ./.github/workflows/security.yml');
    expect(call).toMatch(/with:\n {6}gate: true/);
    expect(call).toContain('security-events: write');
  });

  it('lance gitleaks et codeql une seule fois par pull request, via ci.yml', () => {
    for (const name of ['gitleaks', 'codeql']) {
      expect(job(security, name), name).toContain(
        "if: ${{ github.event_name != 'pull_request' || inputs.gate }}",
      );
    }
  });

  it('garde une seule catégorie CodeQL, pour comparer une PR à sa base', () => {
    expect(job(security, 'codeql')).toContain('category: .github/workflows/security.yml:codeql');
  });

  it('laisse audit et sbom hors du mode bloquant', () => {
    for (const name of ['audit', 'sbom']) {
      expect(job(security, name), name).toContain('if: ${{ !inputs.gate }}');
    }
  });

  it('ne partage pas le groupe de concurrence avec le workflow appelant', () => {
    const concurrency = security.split(/^concurrency:\n/m)[1].split(/^jobs:/m)[0];
    expect(concurrency).not.toContain('github.workflow');
    expect(concurrency).toContain("inputs.gate && 'gate' || 'direct'");
  });
});
