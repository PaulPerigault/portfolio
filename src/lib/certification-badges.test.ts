import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import en from '@/content/en/certifications.json';
import fr from '@/content/fr/certifications.json';

const WIDTH_AT = 16;
const HEIGHT_AT = 20;

describe('badges des certifications', () => {
  for (const [lang, content] of Object.entries({ fr, en })) {
    it(`${lang} : chaque certification obtenue a un fichier aux dimensions déclarées`, () => {
      for (const item of content.items.filter((cert) => cert.status === 'achieved')) {
        const badge = 'badge' in item ? item.badge : undefined;
        expect(badge, item.id).toBeDefined();
        const png = readFileSync(`public${badge?.src}`);
        expect([png.readUInt32BE(WIDTH_AT), png.readUInt32BE(HEIGHT_AT)]).toEqual([
          badge?.width,
          badge?.height,
        ]);
      }
    });
  }
});
