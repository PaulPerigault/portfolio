// Réponses DNS réelles, relevées le 2026-12-24. Aucun réseau.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkZone } from './lib/transport-dns.mjs';
import { caaAuthorities, devDmarc, frDmarc } from './lib/transport-policy.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const recorded = JSON.parse(read('./__fixtures__/transport-dns.json'));
const authorities = caaAuthorities(read('../infra/modules/dns-caa/variables.tf'));
const FR = 'paulperigault.fr';
const DEV = 'paulperigault.dev';

const settle = async ({ value, code }) => {
  if (code) throw Object.assign(new Error(code), { code });
  return value;
};
const run = (zone, { caa, dmarc, answers = {} } = {}) =>
  checkZone(
    { zone, dmarc: 'quarantine' },
    {
      authorities,
      resolver: {
        resolveCaa: () => settle(caa ?? recorded[zone].caa),
        resolveTxt: () => settle(dmarc ?? recorded[zone].dmarc),
      },
      query: async (server, name, type) =>
        answers[server]?.[type] ?? recorded[name].query[server][type],
    },
  );
const failed = (results) => results.filter((r) => r.level === 'fail').map((r) => r.id);
const published = (values) => ({
  value: ['issue', 'issuewild'].flatMap((tag) => values.map((value) => ({ [tag]: value }))),
});

describe('politique lue dans OpenTofu', () => {
  it('lit les autorités CAA et les deux politiques DMARC', () => {
    expect(authorities).toContain('pki.goog;cansignhttpexchanges=yes');
    expect(authorities).toHaveLength(4);
    expect(devDmarc(read('../infra/main.tf'))).toBe('quarantine');
    expect(frDmarc(read('../infra/modules/zone-fr/variables.tf'))).toBe('none');
    expect(() => devDmarc('')).toThrow(/introuvable/);
  });
});

describe('checkZone', () => {
  it('retrouve les écarts du relevé', async () => {
    expect(failed(await run(FR))).toEqual([`caa-absent:${FR}`, `dmarc-absent:${FR}`]);
    expect(failed(await run(DEV))).toEqual([
      `caa-absent:${DEV}`,
      `dmarc-weak:${DEV}`,
      `dnssec-ds:${DEV}`,
    ]);
  });

  it('accepte la liste CAA du code, et refuse une autorité en plus ou en moins', async () => {
    const spaced = authorities.map((value) => value.replace(';', ' ; '));
    expect(failed(await run(FR, { caa: published(spaced) }))).not.toContain(`caa-list:${FR}`);
    for (const values of [[...authorities, 'autre.example'], authorities.slice(1)]) {
      expect(failed(await run(FR, { caa: published(values) }))).toContain(`caa-list:${FR}`);
    }
  });

  it('accepte une politique DMARC plus stricte que le code', async () => {
    const dmarc = { value: [['v=DMARC1; ', 'p=reject']] };
    expect(failed(await run(DEV, { dmarc }))).not.toContain(`dmarc-weak:${DEV}`);
  });

  it.each(['p=quarantine; pct=50', 'p=reject; sp=none'])('refuse le DMARC « %s »', async (tags) => {
    const dmarc = { value: [[`v=DMARC1; ${tags}`]] };
    expect(failed(await run(DEV, { dmarc }))).toContain(`dmarc-weak:${DEV}`);
  });

  it('échoue quand un résolveur ne valide pas la zone signée', async () => {
    const A = { ...recorded[FR].query['1.1.1.1'].A, ad: false };
    const results = await run(FR, { answers: { '8.8.8.8': { A } } });
    expect(failed(results)).toContain(`dnssec-ad:${FR}`);
  });

  it('ne prend pas un refus ou une panne pour une absence', async () => {
    // 9.9.9.9 refusait le réseau du relevé : sa réponse REFUSED sert de cas de panne.
    const answers = { '8.8.8.8': recorded[DEV].query['9.9.9.9'] };
    const results = await run(DEV, { answers, caa: { code: 'ESERVFAIL' } });
    expect(failed(results)).toEqual([
      `caa-lookup:${DEV}`,
      `dmarc-weak:${DEV}`,
      `dnssec-lookup:${DEV}`,
    ]);
  });
});
