import { expect, test } from '@playwright/test';
import { loadContent } from './helpers/content';
import {
  BADGES,
  certificationsOf,
  certificationUi,
  HOST,
  SCENE_REQUEST,
  TOGGLE,
  watchRequests,
} from './helpers/milestones';

for (const lang of ['fr', 'en'] as const) {
  const ui = certificationUi(lang);
  const { items } = certificationsOf(lang);
  const hint = loadContent<{ a11y: { new_tab: string } }>(lang, 'ui').a11y.new_tab;

  test.describe(`certifications, badges par défaut (${lang})`, () => {
    test('chaque badge a son nom lié à Credly et sa date d’obtention', async ({ page }) => {
      await page.goto(`/${lang}/`);
      const rows = page.locator(BADGES);
      await expect(rows).toHaveCount(items.length);
      for (const [index, item] of items.entries()) {
        const row = rows.nth(index);
        const link = row.getByRole('link');
        await expect(link).toHaveAttribute('href', item.verifyUrl ?? '');
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        await expect(link).toHaveAccessibleName(`${item.name} (${hint})`);
        await expect(row).toContainText(ui['achieved'] ?? '');
        await expect(row.locator('time')).toHaveAttribute('datetime', item.date ?? '');
      }
      await expect(page.locator('#certifications')).not.toContainText(/Expire/i);
    });

    test('aucun badge n’est téléchargé à l’ouverture sur un écran de bureau', async ({ page }) => {
      const requested = watchRequests(page);
      await page.setViewportSize({ width: 1350, height: 940 });
      await page.goto(`/${lang}/`);
      await page.waitForLoadState('networkidle');
      expect(requested.filter((url) => url.includes('/image/badges/'))).toEqual([]);
    });

    test('le badge de l’émetteur est intact, différé et sans alternative', async ({ page }) => {
      await page.goto(`/${lang}/`);
      for (const [index, item] of items.entries()) {
        const image = page.locator(BADGES).nth(index).locator('img');
        await expect(image).toHaveAttribute('alt', '');
        await image.evaluate((img) => img.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await expect(image).toHaveAttribute('src', item.badge?.src ?? '');
        await expect
          .poll(() =>
            image.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]),
          )
          .toEqual([item.badge?.width, item.badge?.height]);
      }
    });

    test('sans clic : ni scène ni code 3D, même après avoir parcouru la page', async ({ page }) => {
      const requested = watchRequests(page);
      await page.goto(`/${lang}/`);
      await page.locator('#certifications').evaluate((e) => e.scrollIntoView());
      await page.keyboard.press('Shift');
      await page.waitForTimeout(800);
      await expect(page.locator(HOST)).toHaveCount(0);
      await expect(page.locator('canvas')).toHaveCount(0);
      await expect(page.getByRole('button', { name: ui['open'] ?? '' })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
      expect(requested.filter((url) => SCENE_REQUEST.test(url))).toEqual([]);
    });
  });

  test.describe(`certifications, sans JavaScript (${lang})`, () => {
    test.use({ javaScriptEnabled: false });

    test('badges et liens Credly présents, aucun bouton ni scène', async ({ page }) => {
      await page.goto(`/${lang}/`);
      await expect(page.locator(`${BADGES} a[href*="credly.com"]`)).toHaveCount(items.length);
      await expect(page.locator(`${BADGES} img`)).toHaveCount(items.length);
      for (const [index, item] of items.entries()) {
        const image = page.locator(BADGES).nth(index).locator('img');
        await image.scrollIntoViewIfNeeded();
        await expect
          .poll(() => image.evaluate((img: HTMLImageElement) => img.currentSrc))
          .toContain(item.badge?.src ?? '');
      }
      await expect(page.locator(TOGGLE)).toBeHidden();
      await expect(page.locator(HOST)).toHaveCount(0);
    });
  });
}
