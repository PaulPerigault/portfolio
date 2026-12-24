// Mesure de la part de TLS 1.2, avec des doublures de `fetch` et de la console.
import { describe, expect, it } from 'vitest';
import { tlsStats } from './infra-tls-stats.mjs';

const TOKEN = 'fake-analytics';
const NOW = new Date('2026-12-24T15:30:00Z');

const row = (protocol, count, agent = 'Firefox', host = 'paulperigault.fr') => ({
  host,
  protocol,
  agent,
  count,
});
const group = ({ host, protocol, agent, count }) => ({
  count,
  dimensions: { clientRequestHTTPHost: host, clientSSLProtocol: protocol, userAgent: agent },
});

const setup = ({ groups = [], errors, status = 200, zones = [{ id: 'z1' }], env } = {}) => {
  const calls = [];
  const lines = [];
  const graphql = { data: { viewer: { zones: [{ httpRequestsAdaptiveGroups: groups }] } }, errors };
  return {
    calls,
    lines,
    deps: {
      env: env ?? { CLOUDFLARE_ANALYTICS_TOKEN: TOKEN },
      fetch: async (url, options) => {
        calls.push({ url, options });
        const isQuery = url.endsWith('/graphql');
        return {
          ok: !isQuery || status === 200,
          status,
          json: async () => (isQuery ? graphql : { result: zones }),
        };
      },
      log: (line) => lines.push(line),
    },
  };
};

describe('tlsStats', () => {
  it('lit chaque zone, un jour UTC complet à la fois, sur 7 jours', async () => {
    const { calls, deps } = setup();
    expect(await tlsStats(deps, NOW)).toBe(0);
    const queries = calls.filter((call) => call.options.method === 'POST');
    const bodies = queries.map((call) => JSON.parse(call.options.body));
    expect(queries).toHaveLength(14);
    expect(bodies[0].variables).toEqual({
      zone: 'z1',
      start: '2026-12-17T00:00:00Z',
      end: '2026-12-18T00:00:00Z',
    });
    expect(bodies[6].variables.end).toBe('2026-12-24T00:00:00Z');
    expect(bodies[0].query).toMatch(/limit: 5000[^)]*requestSource: "eyeball"/);
    expect(calls[0].url).toMatch(/zones\?name=paulperigault\.fr$/);
    expect(calls.map((call) => call.url).join()).toMatch(/name=paulperigault\.dev/);
  });

  it('affiche les parts et le verdict sans jamais écrire le jeton', async () => {
    const groups = [group(row('TLSv1.2', 1, 'curl\u001b[2J')), group(row('TLSv1.3', 3))];
    const { lines, deps } = setup({ groups });
    await tlsStats(deps, NOW);
    const output = lines.join('\n');
    expect(output).toMatch(/part de TLS 1\.2 : 25\.00 %/);
    expect(output).toMatch(/jamais en 1\.3 {2}curl\?\[2J/);
    expect(output).toMatch(/verdict : données insuffisantes/);
    expect(output).toMatch(/échantillonnage.*imité/);
    expect(output).not.toMatch(/tronqués/);
    expect(output).not.toContain(TOKEN);
  });

  it('signale une journée qui atteint la limite', async () => {
    const groups = Array.from({ length: 5000 }, () => group(row('TLSv1.3', 1)));
    const { lines, deps } = setup({ groups });
    await tlsStats(deps, NOW);
    expect(lines.join('\n')).toMatch(/tronqués.*paulperigault\.fr 2026-12-17/);
    expect(lines.join('\n')).toMatch(/verdict : données insuffisantes \(total tronqué\)/);
    expect(lines.join('\n')).not.toMatch(/verdict : Refuser/);
  });

  it.each([{}, { CLOUDFLARE_ANALYTICS_TOKEN: 'deux\nlignes' }])(
    'refuse de partir sans jeton lisible (%o)',
    async (env) => {
      const { calls, deps } = setup({ env });
      await expect(tlsStats(deps, NOW)).rejects.toThrow(/^CLOUDFLARE_ANALYTICS_TOKEN[^\n]*$/);
      expect(calls).toHaveLength(0);
    },
  );

  it('traite un tableau `errors` comme un échec et masque le jeton', async () => {
    const { deps } = setup({ errors: [{ message: `refus ${TOKEN}` }] });
    await expect(tlsStats(deps, NOW)).rejects.toThrow('API Cloudflare (GraphQL) : refus ***');
  });

  it('échoue sur un statut HTTP ou une zone introuvable', async () => {
    await expect(tlsStats(setup({ status: 403 }).deps, NOW)).rejects.toThrow(/403/);
    await expect(tlsStats(setup({ zones: [] }).deps, NOW)).rejects.toThrow(/Zone Read/);
  });
});
