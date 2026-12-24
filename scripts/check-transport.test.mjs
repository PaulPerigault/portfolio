// Rapports testssl.sh réels, relevés en production le 2026-12-24. Aucun réseau, aucun Docker.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IMAGE, parseReport, scanHost } from './lib/testssl.mjs';
import { checkReport } from './lib/transport-tls.mjs';

const today = new Date('2026-12-24T12:00:00Z');
const DESIGN = 'design.paulperigault.dev';
const WWW = 'www.paulperigault.fr';
const text = (host) =>
  readFileSync(new URL(`./__fixtures__/testssl/${host}.json`, import.meta.url), 'utf8');
const report = (host) => parseReport(text(host));
const levels = (results) => Object.fromEntries(results.map((r) => [r.id, r.level]));
const failed = (results) => results.filter((r) => r.level === 'fail').map((r) => r.id);
const changed = (host, id, finding) => {
  const map = report(host);
  if (finding === undefined) map.delete(id);
  else map.set(id, { ...map.get(id), finding });
  return map;
};

describe('rapport testssl.sh', () => {
  it('contrôle chacun des deux certificats du design system, CA P-256 en avertissement', () => {
    const results = checkReport(report(DESIGN), DESIGN, today);
    expect(levels(results)).toMatchObject({
      [`tls-versions:${DESIGN}`]: 'ok',
      [`tls-kem:${DESIGN}`]: 'ok',
      [`cert:${DESIGN} <hostCert#1>`]: 'ok',
      [`cert:${DESIGN} <hostCert#2>`]: 'warn',
      [`headers:${DESIGN}`]: 'ok',
    });
    expect(failed(results)).toEqual([]);
    const later = checkReport(report(DESIGN), DESIGN, new Date('2027-01-16T00:00:00Z'));
    expect(failed(later)).toContain(`cert:${DESIGN} <hostCert#2>`);
  });

  it('refuse TLS 1.0 à 1.2 hors des hôtes Pages, sans y exiger les en-têtes', () => {
    const results = checkReport(report(WWW), WWW, today);
    expect(failed(results)).toEqual([`tls-versions:${WWW}`]);
    expect(results[0].detail).toContain('TLS1_2 : offered');
    expect(results.some((r) => r.id.startsWith('headers:'))).toBe(false);
  });

  it.each([
    ['SSLv3', 'offered (NOT ok)', 'tls-protocols'],
    ['TLS1_3', 'not offered', 'tls-protocols'],
    ['FS_KEMs', 'None', 'tls-kem'],
    ['TLS1', 'offered (deprecated)', 'tls-versions'],
    ['Referrer-Policy', undefined, 'headers'],
    ['cert <hostCert#1>', 'illisible', 'cert'],
    ['cert_numbers', undefined, 'scan'],
  ])('échoue quand %s change', (id, finding, check) => {
    const results = checkReport(changed(DESIGN, id, finding), DESIGN, today);
    expect(failed(results).some((failure) => failure.startsWith(`${check}:`))).toBe(true);
  });

  it('échoue à moins de 14 jours de l’expiration, ou sans date', () => {
    const late = new Date('2027-01-13T12:00:00Z');
    expect(failed(checkReport(report(DESIGN), DESIGN, late))).toEqual([
      `expiry:${DESIGN} <hostCert#1>`,
      `expiry:${DESIGN} <hostCert#2>`,
    ]);
    const without = changed(DESIGN, 'cert_notAfter <hostCert#2>', undefined);
    expect(failed(checkReport(without, DESIGN, today))).toEqual([`expiry:${DESIGN} <hostCert#2>`]);
  });

  it('refuse un rapport vide ou illisible', () => {
    for (const bad of ['', '[]', '{}', '[{']) expect(() => parseReport(bad)).toThrow(/testssl/);
  });

  it('lance l’image épinglée, l’hôte en argument, avec un délai de 5 minutes', async () => {
    const calls = [];
    const run = async (...call) => (calls.push(call), { stdout: text(WWW) });
    await scanHost(WWW, run);
    const [command, args, options] = calls[0];
    expect(command).toBe('docker');
    expect(IMAGE).toMatch(/@sha256:[0-9a-f]{64}$/);
    expect(args).toContain(IMAGE);
    expect(args.at(-1)).toBe(WWW);
    expect(options.timeout).toBe(300_000);
  });
});
