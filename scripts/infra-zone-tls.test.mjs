import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Le module est testé par infra/tests/zone_tls.tftest.hcl ; ici, son branchement à la racine.
const main = readFileSync('infra/main.tf', 'utf8');
const block = main.match(/^module "zone_tls" \{\n([\s\S]*?)^\}/m)?.[1] ?? '';

describe('TLS 1.3 minimum', () => {
  it('couvre les deux zones, sans version plus basse que celle du module', () => {
    expect(block).toMatch(/dev = data\.cloudflare_zone\.services\.zone_id/);
    expect(block).toMatch(/fr = module\.zone_fr\.zone_id/);
    expect(block).toMatch(/zone_id\s+= each\.value/);
    expect(block).not.toContain('min_version');
  });
});
