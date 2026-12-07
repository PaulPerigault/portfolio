import { describe, expect, it } from 'vitest';
import { fillPlaceholders, linkPlaceholders } from './placeholders';

describe('fillPlaceholders', () => {
  it('remplace toutes les occurrences', () => {
    expect(fillPlaceholders('{a} et {a}, puis {b}', { a: '1', b: '2' })).toBe('1 et 1, puis 2');
  });

  it('laisse une clé inconnue visible plutôt que de l’effacer', () => {
    expect(fillPlaceholders('écrire à {email}', {})).toBe('écrire à {email}');
  });

  it('remplace par une valeur vide connue (clé connue ≠ clé inconnue)', () => {
    expect(fillPlaceholders('a{x}b', { x: '' })).toBe('ab');
  });
});

describe('linkPlaceholders', () => {
  const links = { email: { text: 'a@b.test', href: 'mailto:a@b.test' } };

  it('rend chaque clé connue sous forme de lien, entourée de son texte', () => {
    expect(linkPlaceholders('Contact : {email}.', links)).toEqual([
      { text: 'Contact : ' },
      links.email,
      { text: '.' },
    ]);
  });

  it('laisse une clé inconnue telle quelle', () => {
    expect(linkPlaceholders('{autre}', links)).toEqual([{ text: '{autre}' }]);
  });
});
