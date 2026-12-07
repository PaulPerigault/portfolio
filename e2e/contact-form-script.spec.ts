import { expect, test, type Page } from '@playwright/test';

const CONTACT_CHUNK = /\/_astro\/contact-form\.[^/]+\.js$/;

const contactRequests = async (page: Page, path: string): Promise<string[]> => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (CONTACT_CHUNK.test(request.url())) requests.push(request.url());
  });
  await page.goto(path, { waitUntil: 'networkidle' });
  return requests;
};

for (const lang of ['fr', 'en']) {
  test(`${lang} : le script du formulaire est chargé avec le formulaire`, async ({ page }) => {
    expect(await contactRequests(page, `/${lang}/`)).toHaveLength(1);
  });

  test(`${lang} : aucun script de contact sans formulaire`, async ({ page }) => {
    await page.route(`**/${lang}/`, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/\sdata-contact-form(?=[\s>=])/, '');
      await route.fulfill({ response, body });
    });
    expect(await contactRequests(page, `/${lang}/`)).toEqual([]);
    await expect(page.locator('[data-contact-form]')).toHaveCount(0);
  });
}
