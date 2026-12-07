import type { Page } from '@playwright/test';
import { loadContent, type TestLang } from './content';

interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  code?: string;
  status: 'achieved' | 'planned';
  date?: string;
  verifyUrl?: string;
  badge?: { src: string; width: number; height: number };
}

export interface CertificationContent {
  goal: { label: string };
  items: CertificationItem[];
}

export const HOST = '[data-pp-milestones]';

/** Le parcours dans l'ordre de la liste : date croissante, sans date en dernier. */
export const certificationsOf = (lang: TestLang): CertificationContent => {
  const content = loadContent<CertificationContent>(lang, 'certifications');
  const undated = '9999';
  const items = [...content.items].sort((a, b) =>
    (a.date ?? undated).localeCompare(b.date ?? undated),
  );
  return { ...content, items };
};

/** Étapes de la liste : les certifications, puis l'objectif. */
export const stepCount = (content: CertificationContent): number => content.items.length + 1;

export const TOGGLE = '[data-certification-toggle]';
export const BADGES = '[data-certification-list] > li';
export const STATUS = '[data-certification-status]';
export const SCENE_REQUEST = /\/_astro\/(milestones-3d\.|dist\.|pp_milestones)/;

export const certificationUi = (lang: TestLang): Record<string, string> =>
  loadContent<{ certifications: Record<string, string> }>(lang, 'ui').certifications;

export const openScene = async (page: Page): Promise<void> => {
  await page.locator(TOGGLE).click();
};

export const watchRequests = (page: Page): string[] => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  return requested;
};
