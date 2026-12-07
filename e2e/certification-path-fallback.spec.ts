import { expect, test, type Page } from '@playwright/test';
import {
  BADGES,
  certificationsOf,
  certificationUi,
  HOST,
  openScene,
  STATUS,
  TOGGLE,
  watchRequests,
} from './helpers/milestones';

const expectFailure = async (page: Page, lang: 'fr' | 'en'): Promise<void> => {
  const { items } = certificationsOf(lang);
  await expect(page.locator(STATUS)).toHaveText(certificationUi(lang)['unavailable'] ?? '', {
    timeout: 15000,
  });
  await expect(page.locator(HOST)).toHaveCount(0);
  await expect(page.locator(TOGGLE)).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator(TOGGLE)).toBeFocused();
  await expect(page.locator(`${BADGES} a[href*="credly.com"]`)).toHaveCount(items.length);
  await expect(page.locator(`${BADGES} a`).first()).toBeVisible();
};

for (const lang of ['fr', 'en'] as const) {
  test.describe(`scène des certifications, replis (${lang})`, () => {
    test('mouvement réduit : la scène s’ouvre en étapes, sans piste haute', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`/${lang}/`);
      await openScene(page);
      await expect(page.locator(HOST)).toHaveAttribute('data-state', 'enhanced');
      await expect(page.locator(HOST)).toHaveAttribute('data-mode', 'steps');
      await expect(page.locator(`${HOST} [data-pp-track]`)).not.toHaveAttribute('style', /steps/);
    });

    test('économie de données : aucun .wasm, message clair', async ({ page }) => {
      const requested = watchRequests(page);
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'connection', { value: { saveData: true } });
      });
      await page.goto(`/${lang}/`);
      await openScene(page);
      await expectFailure(page, lang);
      expect(requested.filter((url) => /\.wasm$|pp_milestones/.test(url))).toEqual([]);
    });

    test('WebGL2 absent : message clair, badges conservés', async ({ page }) => {
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (
          this: HTMLCanvasElement,
          type: string,
          ...rest: unknown[]
        ) {
          return type === 'webgl2' ? null : Reflect.apply(original, this, [type, ...rest]);
        } as typeof original;
      });
      await page.goto(`/${lang}/`);
      await openScene(page);
      await expectFailure(page, lang);
    });

    for (const [name, pattern] of [
      ['code de la scène', '**/_astro/milestones-3d.*.js'],
      ['WebAssembly', '**/*.wasm'],
    ] as const) {
      test(`${name} inaccessible : message clair`, async ({ page }) => {
        await page.route(pattern, (route) => route.abort());
        await page.goto(`/${lang}/`);
        await openScene(page);
        await expectFailure(page, lang);
      });
    }

    test('perte du contexte WebGL sans restauration : message clair', async ({ page }) => {
      await page.goto(`/${lang}/`);
      await openScene(page);
      await expect(page.locator(HOST)).toHaveAttribute('data-state', 'enhanced');
      await page.locator(`${HOST} canvas`).evaluate((canvas: HTMLCanvasElement) => {
        canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
      });
      await expectFailure(page, lang);
    });
  });
}
