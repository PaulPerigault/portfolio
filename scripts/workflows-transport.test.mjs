// Veille quotidienne du transport : planifiée, sans autre secret que le jeton du run, sans npm ci.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const workflow = readFileSync('.github/workflows/transport.yml', 'utf8');

it('lance check:transport chaque jour et ouvre une issue en cas d’échec', () => {
  expect(workflow).toMatch(/schedule:\n\s+- cron: '\d+ \d+ \* \* \*'/);
  expect(workflow).toContain('workflow_dispatch:');
  expect(workflow).toContain('run: npm run check:transport -- --report');
  expect(workflow).not.toContain('continue-on-error');
});

it('n’a que la lecture du code et l’écriture d’issues', () => {
  expect(workflow).toContain('\npermissions: {}\n');
  expect(workflow).toMatch(/permissions:\n\s+contents: read\n\s+issues: write\n\s+steps:/);
  expect(workflow.match(/secrets\.\w+/g)).toEqual(['secrets.GITHUB_TOKEN']);
  expect(workflow).not.toMatch(/run: npm ci/);
});
