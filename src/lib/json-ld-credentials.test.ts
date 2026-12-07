import { describe, expect, it } from 'vitest';
import { certification, jsonLdInput as input } from '@/test/json-ld-fixtures';
import { buildJsonLd } from './build-json-ld';

type Node = Record<string, unknown>;
const nodes = (data: ReturnType<typeof buildJsonLd>) => data['@graph'] as Node[];

describe('buildJsonLd : certifications, dépôts et page de profil', () => {
  const data = buildJsonLd(input);

  it('relie la personne à ses certifications, avec émetteur et page de vérification', () => {
    const id = 'https://paulperigault.fr/fr/#certification-gcp-cdl';
    expect(nodes(data)[0]).toMatchObject({ hasCredential: [{ '@id': id }] });
    expect(nodes(data)[3]).toMatchObject({
      itemListElement: [
        {
          item: {
            '@id': id,
            credentialCategory: 'certification',
            recognizedBy: { '@type': 'Organization', name: 'Google Cloud' },
            url: certification.verifyUrl,
          },
        },
      ],
    });
  });

  it('attribue chaque dépôt à la personne et date la page de profil', () => {
    expect(nodes(data)[4]).toMatchObject({
      itemListElement: [{ item: { author: { '@id': 'https://paulperigault.fr/#person' } } }],
    });
    expect(nodes(data)[2]).toMatchObject({ dateModified: input.dateModified });
    expect(nodes(buildJsonLd({ ...input, dateModified: undefined }))[2]).not.toHaveProperty(
      'dateModified',
    );
  });

  it('retire de knowsAbout les précisions d’affichage, pas les noms de produits', () => {
    const skills = [
      'Helm (formation)',
      'AWS (school project and certifications)',
      'Java (Spring Boot)',
    ];
    expect(nodes(buildJsonLd({ ...input, skills }))[0]).toMatchObject({
      knowsAbout: ['Helm', 'AWS', 'Java (Spring Boot)'],
    });
  });
});
