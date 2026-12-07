import { SITE } from '@/config/site';
import type { Certification } from '@/domain/certification';
import { LANGS, type Lang } from '@/domain/lang';
import { certificationsInOrder } from './chronology';
import { useTranslations } from './i18n';
import { certificationLine, entityLine } from './markdown-blocks';
import { profileMarkdown, type ProfileData } from './profile-markdown';
import { absoluteUrl } from './seo';

const link = (label: string, path: string): string => `- [${label}](${absoluteUrl(path)})`;

const langSection = (lang: Lang): string => {
  const t = useTranslations(lang);
  return [
    `## ${t(`lang.${lang}`)}`,
    link(t('geo.portfolio'), `/${lang}/`),
    link(t('geo.profile_md'), `/${lang}/index.md`),
    link(t('geo.full_text'), '/llms-full.txt'),
  ].join('\n');
};

const certificationsSection = (certifications: readonly Certification[]): string =>
  [
    '## Certifications',
    ...certificationsInOrder(certifications)
      .filter((cert) => cert.status === 'achieved')
      .map((cert) => certificationLine(cert, 'en', useTranslations('en'))),
  ].join('\n');

const optionalSection = (): string =>
  [
    '## Optional',
    `- [GitHub](${SITE.githubUrl})`,
    `- [LinkedIn](${SITE.linkedinUrl})`,
    ...LANGS.map((lang) => `- [${useTranslations(lang)('geo.cv')}, ${lang}](${SITE.cv[lang]})`),
    `- [${useTranslations('fr')('contact.schools_cv')}](${SITE.cv.school})`,
  ].join('\n');

/** `/llms.txt` (convention llmstxt.org) : résumé FR/EN, certifications et liens vers les profils. */
export const llmsIndex = (certifications: readonly Certification[]): string =>
  [
    `# ${SITE.name}`,
    LANGS.map((lang) => `> ${entityLine(useTranslations(lang))}`).join('\n>\n'),
    ...LANGS.map(langSection),
    certificationsSection(certifications),
    optionalSection(),
  ].join('\n\n') + '\n';

/** `/llms-full.txt` : les profils complets, français puis anglais. */
export const llmsFull = (profiles: readonly ProfileData[]): string =>
  profiles.map((profile) => profileMarkdown(profile)).join('\n---\n\n');
