import type { Certification } from '@/domain/certification';
import type { Lang } from '@/domain/lang';
import type { ProjectNote, ProjectsSnapshot } from '@/domain/project';
import { certificationLabel } from './certifications';
import { formatCalendarDate, formatYearMonth } from './format-date';
import type { useTranslations } from './i18n';
import { visibleTopics } from './projects';
import type { TimelineEntryData } from './timeline';

export type T = ReturnType<typeof useTranslations>;

/** Séparateur des blocs multi-paragraphes (une ligne vide) ; les listes n'utilisent qu'un retour. */
export const BLOCK = '\n\n';

export const section = (title: string, lines: readonly string[], separator = '\n'): string =>
  lines.length > 0 ? `## ${title}\n\n${lines.join(separator)}` : '';

/** Deux-points typographique : espace avant en français (`Clé : valeur`), collé en anglais. */
export const colon = (lang: Lang): string => (lang === 'fr' ? ' :' : ':');

export const entryLines = (
  entries: readonly TimelineEntryData[],
  technologies: string,
  lang: Lang,
): string[] =>
  entries.map((entry) =>
    [
      `### ${entry.title}, ${entry.subtitle}`,
      `*${entry.period}*`,
      entry.description,
      entry.highlights.map(({ title, text }) => `- **${title}**${colon(lang)} ${text}`).join('\n'),
      entry.tags.length > 0 ? `${technologies}${colon(lang)} ${entry.tags.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('\n\n'),
  );

export const certificationLine = (cert: Certification, lang: Lang, t: T): string => {
  const state =
    cert.status === 'achieved' ? t('certifications.achieved') : t('certifications.planned');
  const details = [
    state,
    cert.date && formatCalendarDate(cert.date, lang),
    cert.dateExpires && `${t('certifications.expires')} ${formatYearMonth(cert.dateExpires, lang)}`,
  ]
    .filter(Boolean)
    .join(', ');
  return `- **${certificationLabel(cert)}**, ${cert.issuer} (${details})`;
};

/**
 * Texte d'un dépôt GitHub sur une seule ligne : une puce, un seul lien. L'antislash est échappé
 * avec les crochets, dans la même passe, pour qu'un `\` du texte ne défasse pas l'échappement.
 */
export const inlineText = (value: string): string =>
  value
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\\[\]]/g, '\\$&');

export const noteLine = (note: ProjectNote, lang: Lang): string =>
  `- **${note.title}** (${note.context})${colon(lang)} ${note.description}`;

export const projectLine = (project: ProjectsSnapshot['projects'][number]): string => {
  const details = [project.language, ...visibleTopics(project.topics)]
    .filter(Boolean)
    .map((detail) => inlineText(String(detail)))
    .join(', ');
  const description = project.description ? `: ${inlineText(project.description)}` : '';
  return `- [${project.name}](${project.html_url})${description}${details ? ` (${details})` : ''}`;
};
