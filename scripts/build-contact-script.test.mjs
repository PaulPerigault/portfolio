import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { buildSite, disposeBuild } from './lib/astro-build.mjs';

const BUILD_TIMEOUT_MS = 120_000;

const homeFor = async (siteKey) => {
  const { status, outDir } = await buildSite({ env: { PUBLIC_TURNSTILE_SITEKEY: siteKey } });
  onTestFinished(() => disposeBuild(outDir));
  expect(status).toBe(0);
  return readFileSync(join(outDir, 'fr', 'index.html'), 'utf8');
};

describe('script du formulaire de contact', () => {
  it(
    'n’est pas servi quand le formulaire est absent',
    async () => {
      const page = await homeFor('');
      expect(page).not.toContain('data-contact-form');
      expect(page).not.toContain('ContactForm.astro_astro_type_script');
    },
    BUILD_TIMEOUT_MS,
  );

  it(
    'est servi avec le formulaire',
    async () => {
      const page = await homeFor('1x00000000000000000000AA');
      expect(page).toContain('ContactForm.astro_astro_type_script');
    },
    BUILD_TIMEOUT_MS,
  );
});
