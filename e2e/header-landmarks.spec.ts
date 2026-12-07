import { expect, test } from '@playwright/test';

const WIDTHS = [320, 390, 800, 1280];
const MOBILE_NAV = { fr: 'Menu mobile', en: 'Mobile menu' } as const;

for (const lang of ['fr', 'en'] as const) {
  test.describe(`en-tête et repères (${lang})`, () => {
    for (const width of WIDTHS) {
      test(`à ${width} px, une ancre s’arrête sous l’en-tête réel`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(`/${lang}/#projects`);
        await page.evaluate(() => document.fonts.ready);
        const sizes = await page.evaluate(() => {
          const section = document.querySelector('#projects') as HTMLElement;
          const header = document.querySelector('header') as HTMLElement;
          return {
            margin: parseFloat(getComputedStyle(section).scrollMarginTop),
            header: header.getBoundingClientRect().height,
          };
        });
        expect(Math.abs(sizes.margin - sizes.header)).toBeLessThanOrEqual(1);
      });
    }

    test('le menu mobile a son propre nom de repère', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 700 });
      await page.goto(`/${lang}/`);
      await page.locator('[data-menu-open]').click();
      await expect(page.getByRole('navigation', { name: MOBILE_NAV[lang] })).toBeVisible();
    });

    test('le lien légal du pied de page signale la page courante', async ({ page }) => {
      const link = page.getByRole('contentinfo').locator(`a[href="/${lang}/legal/"]`);
      await page.goto(`/${lang}/`);
      await expect(link).not.toHaveAttribute('aria-current', /.*/);
      await page.goto(`/${lang}/legal/`);
      await expect(link).toHaveAttribute('aria-current', 'page');
    });
  });
}
