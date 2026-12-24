// Écarts connus, code de sortie et issue. Aucun réseau.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TITLE, checkTransport, reportIssue } from './check-transport.mjs';
import { parseReport } from './lib/testssl.mjs';
import { GAPS } from './lib/transport-gaps.mjs';
import { judge } from './lib/transport-verdict.mjs';

const today = new Date('2026-12-24T12:00:00Z');
const PAGES = ['paulperigault.fr', 'design.paulperigault.dev'];
const WWW = 'www.paulperigault.fr';
const recorded = readFileSync(
  new URL(`./__fixtures__/testssl/${WWW}.json`, import.meta.url),
  'utf8',
);

describe('écarts connus', () => {
  const entry = { id: `tls-versions:${WWW}`, level: 'fail', detail: 'TLS1' };

  it('avertit avant le 2027-02-01 UTC, échoue à partir de cet instant', () => {
    const before = judge([entry], GAPS, new Date('2027-01-31T23:59:59Z'));
    expect(before.results[0].level).toBe('warn');
    const after = judge([entry], GAPS, new Date('2027-02-01T00:00:00Z'));
    expect(after.results[0].level).toBe('fail');
  });

  it('demande de retirer l’entrée d’un écart refermé', () => {
    const { results, closed } = judge([{ ...entry, level: 'ok' }], GAPS, today);
    expect(results[0].level).toBe('ok');
    expect(closed).toEqual([expect.stringContaining(`retirer « tls-versions:${WWW} »`)]);
  });
});

describe('checkTransport', () => {
  const run = async (scan, gaps = []) => {
    const reported = [];
    const code = await checkTransport({
      scan,
      zones: [],
      now: today,
      gaps,
      log: () => {},
      report: async (failures) => reported.push(...failures),
    });
    return { code, reported };
  };

  it('échoue pour un hôte sans mesure, et signale les six', async () => {
    const { code, reported } = await run(async () => {
      throw new Error('délai dépassé');
    });
    expect(code).toBe(1);
    expect(reported).toHaveLength(6);
  });

  it('réussit, sans rien signaler, quand seuls des écarts connus restent', async () => {
    const unreachable = PAGES.map((host) => ({
      id: `scan:${host}`,
      until: new Date('2027-02-01T00:00:00Z'),
    }));
    const scan = async (host) => {
      if (PAGES.includes(host)) throw new Error('absent');
      return parseReport(recorded);
    };
    const { code, reported } = await run(scan, [...GAPS, ...unreachable]);
    expect(code).toBe(0);
    expect(reported).toEqual([]);
  });
});

describe('issue', () => {
  const fakeGithub = (titles) => {
    const posts = [];
    const fetch = async (url, init = {}) => {
      if (init.method === 'POST') posts.push(JSON.parse(init.body));
      const data = init.method ? { html_url: 'u' } : titles.map((title) => ({ title }));
      return { ok: true, json: async () => data };
    };
    return { posts, github: { fetch, token: 't', repo: 'o/r' } };
  };
  const failures = [{ id: 'caa-list:paulperigault.fr', detail: 'issue : vide' }];

  it('ouvre une seule issue, qui liste les échecs', async () => {
    const first = fakeGithub([]);
    await reportIssue(first.github, failures, () => {});
    expect(first.posts).toEqual([
      { title: TITLE, body: expect.stringContaining('`caa-list:paulperigault.fr` : issue : vide') },
    ]);
    const second = fakeGithub([TITLE]);
    await reportIssue(second.github, failures, () => {});
    expect(second.posts).toEqual([]);
  });
});
