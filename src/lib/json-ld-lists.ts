import { SITE } from '@/config/site';
import { achieved, certificationId, organization, personRef, type JsonLdInput } from './json-ld';
import { absoluteUrl } from './seo';

type Node = Record<string, unknown>;

const listNode = (name: string, pageUrl: string, key: string, items: Node[]): Node => ({
  '@type': 'ItemList',
  '@id': `${pageUrl}#${key}`,
  name,
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    item,
  })),
});

export const certificationsNode = ({ path, certifications }: JsonLdInput): Node[] => {
  const pageUrl = absoluteUrl(path);
  const items = achieved(certifications).map((cert) => ({
    '@type': 'EducationalOccupationalCredential',
    '@id': certificationId(path, cert),
    name: cert.name,
    credentialCategory: 'certification',
    recognizedBy: organization('Organization', cert.issuer),
    ...(cert.verifyUrl ? { url: cert.verifyUrl } : {}),
    ...(cert.date ? { dateCreated: cert.date } : {}),
  }));
  return items.length > 0 ? [listNode('Certifications', pageUrl, 'certifications', items)] : [];
};

export const projectsNode = ({ path, projectNames }: JsonLdInput): Node[] => {
  const pageUrl = absoluteUrl(path);
  const items = projectNames.map((name) => ({
    '@type': 'SoftwareSourceCode',
    '@id': `${pageUrl}#project-${name}`,
    name,
    url: `${SITE.githubUrl}/${name}`,
    codeRepository: `${SITE.githubUrl}/${name}`,
    author: personRef(),
  }));
  return items.length > 0 ? [listNode('Projects', pageUrl, 'projects', items)] : [];
};
