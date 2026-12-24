// gitleaks et CodeQL bloquent une PR par le check requis `ci` (#490).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name) => readFileSync(`.github/workflows/${name}`, 'utf8');
const ci = read('ci.yml');
const scan = read('code-scan.yml');
const security = read('security.yml');

const job = (text, name) =>
  text.split(new RegExp(`^ {2}${name}:\\n`, 'm'))[1]?.split(/^ {2}(?=\S)/m)[0] ?? '';

describe('analyse du code bloquante (code-scan.yml appelé par ci.yml)', () => {
  it('fait dépendre le check requis `ci` du job `code-scan`', () => {
    expect(job(ci, 'ci')).toMatch(/^ {4}needs: \[[^\]]*\bcode-scan\b[^\]]*\]/m);
  });

  it('appelle code-scan.yml sur les pull requests, avec le droit que codeql demande', () => {
    const call = job(ci, 'code-scan');
    expect(call).toContain("if: github.event_name == 'pull_request'");
    expect(call).toContain('uses: ./.github/workflows/code-scan.yml');
    expect(call).toContain('security-events: write');
  });

  it('lance gitleaks et codeql une seule fois par pull request, sans condition', () => {
    expect(scan).toMatch(/^ {2}workflow_call:/m);
    expect(scan).not.toMatch(/^ {2}pull_request:/m);
    for (const name of ['gitleaks', 'codeql']) {
      expect(job(scan, name), name).not.toMatch(/^ {4}(?:if|continue-on-error):/m);
      expect(job(scan, name), name).not.toBe('');
      expect(job(security, name), name).toBe('');
    }
  });

  it('ne lit que l’historique de la PR sur une PR, tout le dépôt ailleurs', () => {
    const range = "LOG_OPTS: ${{ github.event_name == 'pull_request' && 'HEAD' || '--all' }}";
    expect(job(scan, 'gitleaks')).toContain(range);
  });

  it('garde une seule catégorie CodeQL, pour comparer une PR à sa base', () => {
    expect(job(scan, 'codeql')).toContain('category: .github/workflows/security.yml:codeql');
  });

  it('laisse audit et sbom hors du check requis', () => {
    for (const name of ['audit', 'sbom']) expect(job(security, name), name).not.toBe('');
    expect(ci).not.toContain('security.yml');
  });

  it('ne partage pas le groupe de concurrence avec le workflow appelant', () => {
    const concurrency = scan.split(/^concurrency:\n/m)[1].split(/^jobs:/m)[0];
    expect(concurrency).not.toContain('github.workflow');
  });
});
