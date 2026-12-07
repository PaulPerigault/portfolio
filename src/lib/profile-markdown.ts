import { SITE } from '@/config/site';
import type { CertificationPath } from '@/domain/certification';
import type { Experience } from '@/domain/experience';
import type { Formation } from '@/domain/formation';
import type { Lang } from '@/domain/lang';
import type { ProjectsConfig, ProjectsSnapshot } from '@/domain/project';
import type { SkillCategory } from '@/domain/skill';
import { certificationsInOrder } from './chronology';
import { useTranslations } from './i18n';
import {
  BLOCK,
  certificationLine,
  colon,
  entryLines,
  noteLine,
  projectLine,
  section,
  type T,
} from './markdown-blocks';
import { experienceEntries, formationEntries } from './timeline';

export interface ProfileData {
  readonly lang: Lang;
  readonly skills: readonly SkillCategory[];
  readonly experience: readonly Experience[];
  readonly formation: readonly Formation[];
  readonly certifications: CertificationPath;
  readonly projectsConfig: ProjectsConfig;
  readonly projects: ProjectsSnapshot;
}

const historySections = (data: ProfileData, t: T): string[] => {
  const { lang } = data;
  const present = t('experience.present');
  const tech = t('geo.technologies');
  return [
    section(
      t('experience.title'),
      entryLines(experienceEntries(data.experience, lang, present), tech, lang),
      BLOCK,
    ),
    section(
      t('formation.title'),
      entryLines(formationEntries(data.formation, lang, present), tech, lang),
      BLOCK,
    ),
    section(t('certifications.title'), [
      ...certificationsInOrder(data.certifications.items).map((cert) =>
        certificationLine(cert, lang, t),
      ),
      `- ${t('certifications.goal')}${colon(lang)} ${data.certifications.goal.label}`,
    ]),
  ];
};

const aboutSection = (lang: Lang, t: T): string => {
  const facts = [
    `- ${t('about.location_label')}${colon(lang)} ${t('about.location')}`,
    `- ${t('about.english_label')}${colon(lang)} ${t('about.english')}`,
  ].join('\n');
  return section(t('about.title'), [t('about.body'), facts], BLOCK);
};

/** Projets d'école, puis dépôts GitHub, puis le cadre des projets personnels et ses notes. */
const projectSections = ({ lang, projects, projectsConfig }: ProfileData, t: T): string[] => [
  section(
    t('projects.school_title'),
    projectsConfig.school.map((note) => noteLine(note, lang)),
  ),
  section(t('projects.personal_title'), [
    t('projects.personal_intro'),
    ...projectsConfig.personal.map((note) => noteLine(note, lang)),
  ]),
  section(t('projects.title'), projects.projects.map(projectLine)),
];

const contactSection = (lang: Lang, t: T): string =>
  section(t('contact.title'), [
    `- ${t('contact.email_label')}${colon(lang)} ${SITE.email}`,
    `- GitHub${colon(lang)} ${SITE.githubUrl}`,
    `- LinkedIn${colon(lang)} ${SITE.linkedinUrl}`,
    `- ${t('geo.cv')}${colon(lang)} ${SITE.cv[lang]}`,
  ]);

/** Phrase d'identité reprise par le profil et `llms.txt` : qui, où, ce qui est cherché. */
export const entityLine = (t: T): string =>
  [
    `${SITE.name}.`,
    `${t('hero.role')}.`,
    `${t('hero.school')}.`,
    t('hero.target'),
    t('hero.summary'),
  ].join(' ');

/** Profil complet en Markdown pour une langue : source des fichiers .md et llms-full.txt. */
export const profileMarkdown = (data: ProfileData): string => {
  const { lang } = data;
  const t = useTranslations(lang);
  return [
    `# ${SITE.name} | ${t('hero.role')}`,
    `> ${entityLine(t)}`,
    `${SITE.domain}/${lang}/`,
    aboutSection(lang, t),
    section(
      t('skills.title'),
      data.skills.map((c) => `- **${c.category}**${colon(lang)} ${c.items.join(', ')}`),
    ),
    ...historySections(data, t),
    ...projectSections(data, t),
    contactSection(lang, t),
  ]
    .filter(Boolean)
    .join('\n\n')
    .concat('\n');
};
