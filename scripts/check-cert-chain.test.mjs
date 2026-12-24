import { X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEADLINE, chainOf, checkChain, checkHosts } from './lib/cert-chain.mjs';

// Chaînes réelles, relevées en production le 2026-12-24 (WE1 en P-256, YE1 en P-384).
const recorded = (name) =>
  readFileSync(new URL(`./__fixtures__/cert-chain/${name}.pem`, import.meta.url), 'utf8')
    .match(/-----BEGIN CERTIFICATE-----[^-]+-----END CERTIFICATE-----/g)
    .map((pem) => new X509Certificate(pem));
const lastDay = new Date('2027-01-15T23:59:59Z');

describe('checkChain', () => {
  it('signale une CA P-256 jusqu’au 15 janvier 2027 inclus, puis échoue', () => {
    expect(checkChain(recorded('p256'), lastDay)).toMatchObject({ level: 'warn' });
    expect(checkChain(recorded('p256'), DEADLINE)).toMatchObject({ level: 'fail' });
    expect(checkChain(recorded('p256'), DEADLINE).detail).toContain('CN=WE1');
  });

  it('accepte une chaîne dont toutes les CA sont en P-384', () => {
    expect(checkChain(recorded('p384'), DEADLINE)).toMatchObject({ level: 'ok' });
  });

  it('ne juge que les CA : la clé du site peut rester en P-256', () => {
    const [leaf] = recorded('p256');
    expect(leaf.publicKey.asymmetricKeyDetails.namedCurve).toBe('prime256v1');
    const chain = [leaf, ...recorded('p384').slice(1)];
    expect(checkChain(chain, DEADLINE)).toMatchObject({ level: 'ok' });
  });

  it('trouve une CA P-256 à n’importe quel rang', () => {
    const [leaf, ...authorities] = recorded('p384');
    const weak = recorded('p256')[1];
    expect(checkChain([leaf, ...authorities, weak], DEADLINE)).toMatchObject({ level: 'fail' });
  });

  it('échoue sans aucune CA, même avant l’échéance', () => {
    expect(checkChain(recorded('p384').slice(0, 1), lastDay)).toMatchObject({ level: 'fail' });
  });
});

describe('chainOf', () => {
  it('suit les émetteurs et s’arrête à une racine qui se désigne elle-même', () => {
    const [leaf, authority, root] = recorded('p256').map(({ raw }) => ({ raw }));
    root.issuerCertificate = root;
    authority.issuerCertificate = root;
    leaf.issuerCertificate = authority;
    const names = chainOf(leaf).map((cert) => cert.subject.split('\n').at(-1));
    expect(names).toEqual(['CN=paulperigault.fr', 'CN=WE1', 'CN=GTS Root R4']);
    expect(chainOf({})).toEqual([]);
  });
});

describe('checkHosts', () => {
  it('échoue quand un hôte ne répond pas, même avant l’échéance, sans cacher les autres', async () => {
    const fetcher = async (host) => {
      if (host === 'absent.example') throw new Error('délai dépassé');
      return recorded('p384');
    };
    const results = await checkHosts(lastDay, ['absent.example', 'ok.example'], fetcher);
    expect(results).toEqual([
      { host: 'absent.example', level: 'fail', detail: 'délai dépassé' },
      expect.objectContaining({ host: 'ok.example', level: 'ok' }),
    ]);
  });
});
