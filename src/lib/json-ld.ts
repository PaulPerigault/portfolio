import { SITE } from '@/config/site';
import type { Certification } from '@/domain/certification';
import { LANGS, type Lang } from '@/domain/lang';
import { absoluteUrl } from './seo';

export interface JsonLdInput {
  lang: Lang;
  path: string;
  title: string;
  description: string;
  jobTitle: string;
  summary: string;
  imageUrl: string;
  skills: readonly string[];
  certifications: readonly Certification[];
  projectNames: readonly string[];
  /** Date ISO du dernier changement de contenu, absente sans historique Git. */
  dateModified?: string | undefined;
}

type Node = Record<string, unknown>;

const id = (fragment: string, base = SITE.domain): string => `${base}/#${fragment}`;
const ref = (fragment: string): Node => ({ '@id': id(fragment) });

export const organization = (type: string, name: string): Node => ({ '@type': type, name });

export const personRef = (): Node => ref('person');

export const certificationId = (path: string, cert: Certification): string =>
  `${absoluteUrl(path)}#certification-${cert.id}`;

/** Seules les certifications obtenues sont des titres : une certification planifiée n'en est pas un. */
export const achieved = (certifications: readonly Certification[]): Certification[] =>
  certifications.filter((cert) => cert.status === 'achieved');

/** Précisions d'affichage (`(formation)`, `(projet d’école…)`), qui ne nomment aucune compétence. */
const ANNOTATION = / \((?:formation|training|projet d’école|school project)[^)]*\)$/;

const credentials = ({ path, certifications }: JsonLdInput): Node => {
  const refs = achieved(certifications).map((cert) => ({ '@id': certificationId(path, cert) }));
  return refs.length > 0 ? { hasCredential: refs } : {};
};

const knowledge = ({ skills }: JsonLdInput): Node =>
  skills.length > 0 ? { knowsAbout: skills.map((skill) => skill.replace(ANNOTATION, '')) } : {};

export const personNode = (input: JsonLdInput): Node => ({
  '@type': 'Person',
  '@id': id('person'),
  name: SITE.name,
  url: SITE.domain,
  jobTitle: input.jobTitle,
  description: input.summary,
  email: `mailto:${SITE.email}`,
  hasOccupation: { '@type': 'Occupation', name: input.jobTitle },
  knowsLanguage: LANGS,
  mainEntityOfPage: absoluteUrl(input.path),
  image: input.imageUrl,
  sameAs: [SITE.githubUrl, SITE.linkedinUrl],
  address: {
    '@type': 'PostalAddress',
    addressLocality: SITE.address.locality,
    addressRegion: SITE.address.region,
    addressCountry: SITE.address.country,
  },
  worksFor: organization('Organization', SITE.employer),
  alumniOf: SITE.schools.map((school) => organization('EducationalOrganization', school)),
  ...knowledge(input),
  ...credentials(input),
});

export const websiteNode = (): Node => ({
  '@type': 'WebSite',
  '@id': id('website'),
  url: SITE.domain,
  name: SITE.name,
  inLanguage: LANGS,
  publisher: ref('person'),
});

export const profilePageNode = (input: JsonLdInput): Node => {
  const { lang, path, title, description, dateModified } = input;
  const url = absoluteUrl(path);
  return {
    '@type': 'ProfilePage',
    '@id': `${url}#profile`,
    url,
    name: title,
    description,
    inLanguage: lang,
    isPartOf: ref('website'),
    about: ref('person'),
    mainEntity: ref('person'),
    ...(dateModified ? { dateModified } : {}),
  };
};
