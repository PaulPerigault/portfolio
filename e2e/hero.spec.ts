import { expect, test } from '@playwright/test';
import { loadContent } from './helpers/content';

const CV_BASE = 'https://github.com/PaulPerigault/cv-latex/releases/download/latest';

const COPY = {
  fr: {
    role: 'Apprenti DevOps',
    school: 'Élève-ingénieur ESIEA Paris · WeVii',
    cv: /Télécharger mon CV \(PDF\)/,
    pdf: 'cv-entreprise.pdf',
    contact: /Me contacter/,
  },
  en: {
    role: 'DevOps Apprentice',
    school: 'Engineering student at ESIEA Paris · WeVii',
    cv: /Download my CV \(PDF\)/,
    pdf: 'cv-en.pdf',
    contact: /Get in touch/,
  },
} as const;

for (const lang of ['fr', 'en'] as const) {
  test.describe(`hero (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${lang}/`);
    });

    test('a un seul h1 : le nom, avec rôle et école dans la langue', async ({ page }) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Paul Perigault');
      const hero = page.locator('section[aria-labelledby="hero-title"]');
      await expect(hero.getByText(COPY[lang].role, { exact: true })).toBeVisible();
      await expect(page.getByText(COPY[lang].school)).toBeVisible();
    });

    test('la recherche de CDI est visible au premier écran', async ({ page }) => {
      const { hero } = loadContent<{ hero: { target: string } }>(lang, 'ui');
      await expect(page.getByText(hero.target)).toBeInViewport({ ratio: 1 });
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(page.getByText(hero.target)).toBeInViewport({ ratio: 1 });
    });

    test('les liens d’action pointent vers les bonnes cibles, de façon sûre', async ({ page }) => {
      const cv = page.getByRole('link', { name: COPY[lang].cv });
      await expect(cv).toHaveAttribute('href', `${CV_BASE}/${COPY[lang].pdf}`);
      await expect(cv).toHaveAttribute('rel', 'noopener noreferrer');

      const school = page.locator('#contact a[href$="/cv-ecole.pdf"]');
      await expect(school).toHaveAttribute('href', `${CV_BASE}/cv-ecole.pdf`);
      await expect(school).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(school).toContainText(
        lang === 'fr' ? 'CV pour les écoles (PDF)' : 'CV for schools (PDF, in French)',
      );

      const contact = page.getByRole('link', { name: COPY[lang].contact });
      await expect(contact).toHaveAttribute('href', `/${lang}/#contact`);
      await expect(contact).not.toHaveAttribute('target', /.+/);

      await expect(page.getByRole('link', { name: /^GitHub/ }).first()).toHaveAttribute(
        'href',
        'https://github.com/PaulPerigault',
      );
      await expect(page.getByRole('link', { name: /^LinkedIn/ }).first()).toHaveAttribute(
        'href',
        'https://www.linkedin.com/in/paul-perigault',
      );
    });

    test('la photo est optimisée (avif, repli webp), dimensionnée et chargée en priorité', async ({
      page,
    }) => {
      const photo = page.getByRole('img', {
        name: `Portrait ${lang === 'fr' ? 'de' : 'of'} Paul Perigault`,
        exact: true,
      });
      // `Photo` (design system) : AVIF servi en priorité, WebP en source, JPEG en repli de `<img>`.
      await expect(photo).toHaveAttribute('src', /\.jpg$/);
      await expect(page.locator('picture source[type="image/webp"]')).toHaveCount(1);
      const avif = page.locator('picture source[type="image/avif"]');
      await expect(avif).toHaveAttribute('srcset', /\.avif \d+w$/);
      await expect(photo).toHaveAttribute('width', '200');
      await expect(photo).toHaveAttribute('height', '200');
      await expect(photo).toHaveAttribute('fetchpriority', 'high');
      await expect(photo).toHaveAttribute('loading', 'eager');
      expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    });

    test('les actions se parcourent au clavier dans l’ordre', async ({ page }) => {
      await page.getByRole('link', { name: COPY[lang].cv }).focus();
      const order: string[] = [];
      for (let step = 0; step < 3; step += 1) {
        await page.keyboard.press('Tab');
        order.push(await page.evaluate(() => (document.activeElement as HTMLAnchorElement).href));
      }
      expect(order[0]).toMatch(new RegExp(`/${lang}/#contact$`));
      expect(order[1]).toContain('github.com');
      expect(order[2]).toContain('linkedin.com');
    });
  });
}
