import { expect, test } from '@playwright/test';
import { loadContent, type TestLang } from './helpers/content';

/** Mentions retirées du site : elles ne doivent revenir ni dans les pages ni dans les fichiers. */
const REFUSED = /DevSecOps|\bSOPS\b|Prometheus|Grafana|\bELK\b|Pentest|Espagnol|Spanish|—/i;
const OUTPUTS = [
  '/fr/',
  '/en/',
  '/fr/index.md',
  '/en/index.md',
  '/llms.txt',
  '/llms-full.txt',
] as const;

for (const path of OUTPUTS) {
  test(`${path} ne contient aucune mention retirée`, async ({ request }) => {
    const body = await (await request.get(path)).text();
    expect(body.match(REFUSED)?.[0]).toBeUndefined();
  });
}

interface Notes {
  school: { title: string }[];
  personal: { title: string }[];
}

for (const lang of ['fr', 'en'] as const satisfies readonly TestLang[]) {
  test(`projets décrits, rubrique écoles et profils au pied de page (${lang})`, async ({
    page,
  }) => {
    await page.goto(`/${lang}/`);
    const { school, personal } = loadContent<Notes>(lang, 'projects-config');
    const { projects, contact } = loadContent<Record<string, Record<string, string>>>(lang, 'ui');
    for (const { title } of [...school, ...personal]) {
      await expect(page.getByRole('heading', { level: 4, name: title })).toBeVisible();
    }
    await expect(page.getByText(projects?.['personal_intro'] ?? '')).toHaveCount(1);
    await expect(page.locator('#contact')).toContainText(contact?.['schools_body'] ?? '');
    const footer = page.getByRole('contentinfo');
    for (const name of [/^GitHub/, /^LinkedIn/]) {
      await expect(footer.getByRole('link', { name })).toBeVisible();
    }
  });
}
