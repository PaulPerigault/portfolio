import { SITE } from '@/config/site';
import { LANGS, type Lang } from '@/domain/lang';

const OG_LOCALE: Record<Lang, string> = { fr: 'fr_FR', en: 'en_US' };
const OG_IMAGE_WIDTH = 1200;
const OG_IMAGE_HEIGHT = 630;

export interface SeoInput {
  lang: Lang;
  /** Chemin absolu de la page, avec slashs de début et de fin (`/fr/`). */
  path: string;
  title: string;
  description: string;
  /** Texte de remplacement de la carte de partage. */
  imageAlt: string;
}

export interface Alternate {
  hreflang: string;
  href: string;
}

/** URL absolue sur le domaine canonique (`/fr/` → `https://…/fr/`). */
export const absoluteUrl = (path: string): string => `${SITE.domain}${path}`;

/** Chemin de la même page dans une autre langue (`/fr/a/` → `/en/a/`) ; seul le préfixe change. */
export const pathForLang = (path: string, from: Lang, to: Lang): string => {
  const prefix = `/${from}/`;
  return path.startsWith(prefix) ? `/${to}/${path.slice(prefix.length)}` : path;
};

/** Toutes les versions linguistiques + `x-default` (français). */
export const alternates = (path: string, lang: Lang): Alternate[] => [
  ...LANGS.map((code) => ({ hreflang: code, href: absoluteUrl(pathForLang(path, lang, code)) })),
  { hreflang: 'x-default', href: absoluteUrl(pathForLang(path, lang, 'fr')) },
];

/** Balises Open Graph et Twitter (nom → contenu), toutes dérivées de la même entrée. */
export const socialTags = ({ lang, path, title, description, imageAlt }: SeoInput) => {
  const other = LANGS.find((code) => code !== lang) as Lang;
  const image = absoluteUrl(SITE.ogImagePaths[lang]);
  return {
    property: {
      'og:type': 'website',
      'og:site_name': SITE.name,
      'og:locale': OG_LOCALE[lang],
      'og:locale:alternate': OG_LOCALE[other],
      'og:title': title,
      'og:description': description,
      'og:url': absoluteUrl(path),
      'og:image': image,
      'og:image:width': String(OG_IMAGE_WIDTH),
      'og:image:height': String(OG_IMAGE_HEIGHT),
      'og:image:alt': imageAlt,
    },
    name: {
      'twitter:card': 'summary_large_image',
      'twitter:title': title,
      'twitter:description': description,
      'twitter:image': image,
    },
  };
};

export const canonicalUrl = (path: string): string => absoluteUrl(path);

/**
 * Directive des pages hors index (404). Sans `nofollow` : leurs liens mènent à des
 * pages indexables que les moteurs peuvent suivre.
 */
export const NOINDEX = 'noindex';

const VERIFICATION_VARIABLES = {
  PUBLIC_GOOGLE_SITE_VERIFICATION: 'google-site-verification',
  PUBLIC_BING_SITE_VERIFICATION: 'msvalidate.01',
} as const;

/** Balises de vérification de propriété (Search Console, Bing) issues de variables d'environnement. */
export const verificationTags = (
  env: Readonly<Record<string, unknown>>,
): { name: string; content: string }[] =>
  Object.entries(VERIFICATION_VARIABLES).flatMap(([variable, name]) => {
    const content = env[variable];
    return typeof content === 'string' && content.length > 0 ? [{ name, content }] : [];
  });
