import { expect, test } from '@playwright/test';

const EXPECTED = {
  fr: { role: 'Apprenti DevOps', description: /apprenti DevOps chez WeVii/ },
  en: { role: 'DevOps Apprentice', description: /DevOps apprentice at WeVii/ },
} as const;

for (const [lang, expected] of Object.entries(EXPECTED)) {
  test.describe(`contenu ${lang}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${lang}/`);
    });

    test('titre, description et rôle sont dans la langue de la page', async ({ page }) => {
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        'content',
        expected.description,
      );
      const hero = page.locator('section[aria-labelledby="hero-title"]');
      await expect(hero.getByText(expected.role, { exact: true })).toBeVisible();
    });

    test("n'affiche aucun texte de l'autre langue", async ({ page }) => {
      const other = lang === 'fr' ? EXPECTED.en.role : EXPECTED.fr.role;
      await expect(page.getByText(other, { exact: true })).toHaveCount(0);
    });
  });
}
