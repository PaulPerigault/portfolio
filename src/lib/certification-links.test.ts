import { describe, expect, it } from 'vitest';
import type { Certification } from '@/domain/certification';
import { linkCertificationNames } from './certification-links';

const cert = (id: string, verifyUrl?: string) =>
  ({ id, name: 'Nom', issuer: 'AWS', status: 'planned', verifyUrl }) as Certification;

const row = (id: string) =>
  `<li class="pp-milestones__item" data-pp-item="${id}"><div>` +
  `<strong class="pp-milestones__name" data-pp-name> Nom ${id} </strong></div></li>`;
const detail = (id: string) =>
  `<article data-pp-detail="${id}" hidden><p class="pp-milestones__detail-title">Nom ${id}</p>` +
  `<p>Texte</p></article>`;

describe('linkCertificationNames', () => {
  const html = row('a') + row('b') + detail('a') + detail('b');
  const linked = linkCertificationNames(
    html,
    [cert('a'), cert('b', 'https://x.test/?q="')],
    'neuf',
  );

  it('met le nom en lien dans la liste et le panneau, nouvel onglet annoncé', () => {
    const link =
      '<a href="https://x.test/?q=&quot;" target="_blank" rel="noopener noreferrer" ' +
      'aria-label="Nom b (neuf)">Nom b</a></';
    expect(linked.split(link)).toHaveLength(3);
  });

  it('laisse intacte une certification sans page de vérification', () => {
    expect(linked).toContain(row('a'));
    expect(linked).toContain(detail('a'));
  });
});
