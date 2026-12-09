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
  featured: string[];
  school: { title: string; url?: string }[];
  personal: { title: string; url?: string }[];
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

for (const lang of ['fr', 'en'] as const satisfies readonly TestLang[]) {
  test(`liens des projets d’école et place de la mention des assistants (${lang})`, async ({
    page,
  }) => {
    await page.goto(`/${lang}/`);
    const { school } = loadContent<Notes>(lang, 'projects-config');
    const region = page.locator('#projects');
    for (const { title, url } of school) {
      const links = region.getByRole('heading', { level: 4, name: title }).getByRole('link');
      await expect(links).toHaveCount(url ? 1 : 0);
      if (url) await expect(links).toHaveAttribute('href', url);
    }
    const { projects } = loadContent<{ projects: { personal_intro: string } }>(lang, 'ui');
    const follows = await region.getByText(projects.personal_intro).evaluate((intro) => {
      const grid = document.querySelector('#projects [data-state]') as Element;
      return Boolean(grid.compareDocumentPosition(intro) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(follows).toBe(true);
  });

  test(`les dépôts en vedette suivent l’ordre de la configuration (${lang})`, async ({ page }) => {
    await page.goto(`/${lang}/`);
    const { featured } = loadContent<Notes>(lang, 'projects-config');
    const state = await page.locator('#projects [data-state]').getAttribute('data-state');
    test.skip(state === 'empty' && !process.env['CI'], 'GitHub inaccessible lors du build local');
    const names = page.locator('#projects [data-state] h4 a');
    await expect(names).toHaveText(featured.map((name) => new RegExp(`^\\s*${name}`)));
  });
}

for (const lang of ['fr', 'en'] as const satisfies readonly TestLang[]) {
  test(`l’expérience WeVii tient en un paragraphe, sans rubriques (${lang})`, async ({ page }) => {
    await page.goto(`/${lang}/`);
    const [wevii] = loadContent<{ description: string; highlights?: unknown[] }[]>(
      lang,
      'experience',
    );
    expect(wevii?.highlights ?? []).toHaveLength(0);
    const sentences = wevii?.description.split(/(?<=\.)\s+/) ?? [];
    expect(sentences.length).toBeGreaterThanOrEqual(3);
    expect(sentences.length).toBeLessThanOrEqual(5);
    const region = page.locator('#experience');
    await expect(region).toContainText(wevii?.description ?? '');
  });
}
