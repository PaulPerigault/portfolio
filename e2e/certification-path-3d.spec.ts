import { expect, test, type Page } from '@playwright/test';
import {
  BADGES,
  certificationsOf,
  certificationUi,
  HOST,
  openScene,
  SCENE_REQUEST,
  TOGGLE,
  watchRequests,
} from './helpers/milestones';

declare global {
  interface Window {
    __cspViolations: string[];
  }
}

// Messages émis seuls par Chromium (rastériseur logiciel) et Firefox (contexte jetable, capteur).
const BROWSER_NOISE =
  /GPU stall due to ReadPixels|WebGL context was lost|orientation sensor is deprecated/;
const CANVAS = `${HOST} canvas`;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__cspViolations.push(`${event.violatedDirective} → ${event.blockedURI}`);
    });
  });
});

const problems = (page: Page): string[] => {
  const found: string[] = [];
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !BROWSER_NOISE.test(m.text()))
      found.push(m.text());
  });
  page.on('pageerror', (error) => found.push(error.message));
  return found;
};

for (const lang of ['fr', 'en'] as const) {
  const { items } = certificationsOf(lang);
  const [firstLabel = ''] = items.map((item) => item.name);

  const ui = certificationUi(lang);

  test.describe(`scène 3D des certifications (${lang})`, () => {
    test('s’ouvre au clic : code et wasm demandés alors, console et CSP propres', async ({
      page,
    }) => {
      const found = problems(page);
      const requested = watchRequests(page);
      await page.goto(`/${lang}/`);
      expect(requested.filter((url) => SCENE_REQUEST.test(url))).toEqual([]);
      const wasm = page.waitForResponse((response) => response.url().endsWith('.wasm'));
      await openScene(page);
      expect((await wasm).headers()['content-type']).toBe('application/wasm');
      await expect(page.locator(HOST)).toHaveAttribute('data-state', 'enhanced');
      const box = await page.locator(CANVAS).boundingBox();
      expect(box?.width).toBeGreaterThan(0);
      expect(box?.height).toBeGreaterThan(0);
      await expect(page.locator(`${HOST} [data-pp-panel]`)).toContainText(firstLabel);
      await expect(page.locator(BADGES)).toHaveCount(items.length);
      expect(found).toEqual([]);
      expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
    });

    test('au clavier : ouvre, déplace le focus, ferme et le rend au bouton', async ({ page }) => {
      await page.goto(`/${lang}/`);
      const toggle = page.locator(TOGGLE);
      const scene = page.locator('[data-certification-scene]');
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(toggle).toHaveText(ui['close'] ?? '');
      await expect(scene).toBeFocused();
      await expect(page.locator(HOST)).toHaveAttribute('data-state', 'enhanced');
      await page.keyboard.press('Escape');
      await expect(toggle).toBeFocused();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle).toHaveText(ui['open'] ?? '');
      await expect(scene).toBeHidden();
      await expect(page.locator(CANVAS)).toHaveCount(0);
      await page.keyboard.press('Enter');
      await expect(page.locator(HOST)).toHaveAttribute('data-state', 'enhanced');
      await toggle.click();
      await expect(page.locator(HOST)).toHaveCount(0);
      await expect(toggle).toBeFocused();
    });

    test('le sélecteur HTML change le panneau', async ({ page }) => {
      await page.goto(`/${lang}/`);
      await openScene(page);
      await expect(page.locator(HOST)).toHaveAttribute('data-state', 'enhanced');
      const panel = page.locator(`${HOST} [data-pp-panel]`);
      for (const item of items) {
        await page.locator(`${HOST} [data-pp-item="${item.id}"] button`).click();
        await expect(panel).toContainText(item.name);
      }
      await expect(page.locator(CANVAS)).toHaveAttribute('aria-hidden', 'true');
    });
  });
}
