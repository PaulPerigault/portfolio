// Site de secours (fallback/) : génération des en-têtes et contrôles, sans Caddy.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toCaddy } from './fallback-headers.mjs';
import { headerProblems, tlsProblems } from './lib/fallback-checks.mjs';
import { headersFor, parseHeaders } from './lib/pages-headers.mjs';

const source = readFileSync('public/_headers', 'utf8');
const rules = parseHeaders(source);

describe('en-têtes générés pour Caddy', () => {
  const output = toCaddy(source);

  it('reprend chaque valeur de public/_headers, sans les règles *.pages.dev', () => {
    for (const rule of rules.filter((r) => r.pattern.startsWith('/'))) {
      for (const [name, value] of rule.set) expect(output).toContain(` ${name} "${value}"`);
    }
    expect(output).not.toContain('pages.dev');
    expect(output).not.toContain('x-robots-tag');
  });

  it('laisse `*` traverser les « / » et ne diffère pas un remplacement', () => {
    expect(output).toContain('path_regexp `^\\/.*\\/index\\.md$`');
    expect(output).not.toContain(' -cache-control');
  });

  it('traduit un retrait seul et échappe les guillemets', () => {
    const text = toCaddy('/*\n  A: say "hi"\n/b\n  ! A\n');
    expect(text).toContain('header @h0 a "say \\"hi\\""');
    expect(text).toContain('header @h1 -a');
  });

  it.each([
    ['deux règles qui se cumulent', '/a/*\n  A: 1\n/*/b\n  A: 2\n'],
    ['un nom répété', '/*\n  A: 1\n  A: 2\n'],
    ['une valeur posée après un retrait seul', '/*\n  ! A\n/b\n  A: 1\n'],
    ['un paramètre de chemin', '/:page\n  A: 1\n'],
    ['une valeur à accolades', '/*\n  A: {env.HOME}\n'],
  ])('refuse %s', (_, text) => {
    expect(() => toCaddy(text)).toThrow();
  });
});

describe('contrôles du site de secours', () => {
  it('signale un en-tête manquant', () => {
    const headers = Object.fromEntries(headersFor(rules, '/fr/'));
    const served = { ...headers, 'content-type': 'text/html' };
    expect(headerProblems(rules, '/fr/', served)).toEqual([]);
    delete served['x-frame-options'];
    expect(headerProblems(rules, '/fr/', served)).toHaveLength(1);
  });

  const good = { protocol: 'TLSv1.3', curve: 'secp384r1' };
  const failing = (code) => async (options) => {
    if (options.maxVersion || options.ecdhCurve === 'P-256') {
      throw Object.assign(new Error(code), { code });
    }
    return good;
  };

  it('accepte des refus annoncés par une alerte TLS', async () => {
    expect(await tlsProblems(failing('ERR_SSL_TLSV1_ALERT_PROTOCOL_VERSION'))).toEqual([]);
  });

  it('ne prend pas une connexion impossible pour un refus', async () => {
    expect(await tlsProblems(failing('ECONNREFUSED'))).toHaveLength(2);
  });

  it('signale un serveur trop permissif', async () => {
    const permissive = async () => ({ protocol: 'TLSv1.2', curve: 'prime256v1' });
    expect(await tlsProblems(permissive)).toHaveLength(4);
  });
});

describe('job fallback de ci.yml', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  const action = readFileSync('.github/actions/setup-caddy/action.yml', 'utf8');
  const script = readFileSync('scripts/check-fallback.mjs', 'utf8');

  it('essaie le secours sur l’artefact et compte dans l’agrégat requis', () => {
    expect(ci).toContain('- run: npm run check:fallback');
    expect(ci).toMatch(/ {2}ci:\n[\s\S]*needs: \[[^\]]*\bfallback\b/);
  });

  it('épingle la même version de Caddy que le script, avec sa somme', () => {
    const [, version] = action.match(/default: (\d+\.\d+\.\d+)/);
    expect(script).toContain(`CADDY_VERSION = 'v${version}'`);
    expect(action).toMatch(/default: [0-9a-f]{64}\n/);
    expect(action).toContain('sha256sum -c -');
  });
});
