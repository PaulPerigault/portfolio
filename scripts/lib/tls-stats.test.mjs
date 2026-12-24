// Règle de décision sur TLS 1.2 : fonctions pures.
import { describe, expect, it } from 'vitest';
import { USEFUL_ROBOTS, summarize } from './tls-stats.mjs';

const row = (protocol, count, agent = 'Firefox', host = 'paulperigault.fr') => ({
  host,
  protocol,
  agent,
  count,
});

describe('règle de décision', () => {
  const verdictOf = (...rows) => summarize(rows)[0].verdict;

  it('propose de refuser sous 1 % avec au moins 1000 requêtes TLS', () => {
    expect(verdictOf(row('TLSv1.3', 991), row('TLSv1.2', 9))).toBe('Refuser TLS 1.2');
    expect(verdictOf(row('TLSv1.3', 990), row('TLSv1.2', 10))).toBe('garder');
    expect(verdictOf(row('TLSv1.3', 999), row('none', 5000))).toBe('données insuffisantes');
  });

  it('garde TLS 1.2 dès qu’un robot utile l’utilise', () => {
    const bot = 'Mozilla/5.0 (compatible; bingbot/2.0)';
    expect(verdictOf(row('TLSv1.3', 5000), row('TLSv1.2', 1, bot))).toMatch(/^garder.*Bingbot/);
  });

  it('sépare les hôtes, le HTTP en clair, et liste les robots jamais vus', () => {
    const [dev, fr] = summarize([
      row('TLSv1.3', 2, 'GPTBot/1.0'),
      row('TLSv1.2', 1, 'GPTBot-like', 'paulperigault.dev'),
      row('TLSv1.3', 1, 'GPTBot-like', 'paulperigault.dev'),
      row('TLSv1.1', 2),
      row('none', 7),
    ]);
    expect(dev.agents).toEqual([{ agent: 'GPTBot-like', count: 1, alsoTls13: true }]);
    expect(fr).toMatchObject({ requests: 4, plain: 7, share12: 0, shareLegacy: 0.5 });
    expect(fr.unseen).toEqual(USEFUL_ROBOTS.filter((robot) => robot !== 'GPTBot'));
  });
});
