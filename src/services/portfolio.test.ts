import { beforeAll, describe, expect, it } from 'vitest';
import { loadPortfolio } from './portfolio';
import { runBuild } from './runtime';

const load = (lang: 'fr' | 'en') => runBuild(loadPortfolio(lang));
type Portfolio = Awaited<ReturnType<typeof load>>;

const FRENCH_ACCENTS = /[éèêëàâçùûôîï]/i;
// Noms propres conservés tels quels dans les deux langues.
const PROPER_NOUNS = /Île-de-France/g;

let fr: Portfolio;
let en: Portfolio;

beforeAll(async () => {
  [fr, en] = await Promise.all([load('fr'), load('en')]);
});

describe('contenu réel FR/EN', () => {
  it('valide les deux langues avec les schémas', () => {
    expect(fr.skills.length).toBeGreaterThan(0);
    expect(en.skills.length).toBe(fr.skills.length);
  });

  it('garde la même structure (ids, dates, tailles de listes)', () => {
    expect(en.skills.map((c) => c.items.length)).toEqual(fr.skills.map((c) => c.items.length));
    const key = (e: { id: string; dateStart: string }) => [e.id, e.dateStart];
    expect(en.experience.map(key)).toEqual(fr.experience.map(key));
    expect(en.formation.map(key)).toEqual(fr.formation.map(key));
    const certKey = (c: { id: string; status: string; date?: string | undefined }) => [
      c.id,
      c.status,
      c.date,
    ];
    expect(en.certifications.items.map(certKey)).toEqual(fr.certifications.items.map(certKey));
    expect(en.certifications.goal.label).toBe(fr.certifications.goal.label);
    expect(en.projectsConfig.featured).toEqual(fr.projectsConfig.featured);
    expect(Object.keys(en.projectsConfig.descriptions)).toEqual(
      Object.keys(fr.projectsConfig.descriptions),
    );
    const ids = (notes: readonly { id: string }[]) => notes.map((note) => note.id);
    expect(ids(en.projectsConfig.school)).toEqual(ids(fr.projectsConfig.school));
    expect(ids(en.projectsConfig.personal)).toEqual(ids(fr.projectsConfig.personal));
    const sizes = (p: Portfolio) => p.experience.map((e) => e.highlights.length);
    expect(sizes(en)).toEqual(sizes(fr));
  });

  it('garde les mêmes sections légales (ids, nombre de paragraphes) dans les deux langues', () => {
    const shape = (doc: typeof fr.legal) => doc.sections.map((s) => [s.id, s.paragraphs.length]);
    expect(shape(en.legal)).toEqual(shape(fr.legal));
    expect(en.legal.title).not.toBe(fr.legal.title);
  });

  it('traduit réellement les textes (descriptions différentes)', () => {
    fr.experience.forEach((e, i) => expect(en.experience[i]?.description).not.toBe(e.description));
    fr.formation.forEach((f, i) => expect(en.formation[i]?.description).not.toBe(f.description));
  });

  it("n'a aucun accent français dans les textes EN (hors noms propres)", () => {
    const texts = [
      ...en.skills.flatMap((c) => [c.category, ...c.items]),
      ...en.experience.flatMap((e) => [e.role, e.location, e.description, ...e.tags]),
      ...en.experience.flatMap((e) => e.highlights.flatMap((h) => [h.title, h.text])),
      ...[...en.projectsConfig.school, ...en.projectsConfig.personal].flatMap((n) => [
        n.title,
        n.context,
        n.description,
      ]),
      ...en.formation.flatMap((f) => [f.degree, f.speciality, f.description]),
      ...en.legal.sections.flatMap((s) => [s.title, ...s.paragraphs]),
    ].map((text) => text.replace(PROPER_NOUNS, ''));
    expect(texts.filter((text) => FRENCH_ACCENTS.test(text))).toEqual([]);
  });
});
