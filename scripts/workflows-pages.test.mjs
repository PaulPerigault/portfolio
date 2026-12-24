// Déploiement Cloudflare Pages : même artefact que les e2e, Wrangler du lockfile du Worker,
// secret par l'environnement seulement, sauté proprement tant que le secret n'existe pas. Le jeton
// n'entre dans aucun job qui exécute des scripts d'installation (#489).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name) => readFileSync(`.github/workflows/${name}`, 'utf8');
const jobOf = (text, name) =>
  text.split(new RegExp(`^ {2}${name}:\\n`, 'm'))[1]?.split(/^ {2}\w/m)[0] ?? '';
const preview = jobOf(read('ci.yml'), 'pages-preview');
const lighthouse = jobOf(read('ci.yml'), 'pages-preview-lighthouse');
const production = jobOf(read('deploy.yml'), 'pages');

// Tous les jobs de tous les workflows ; `head` = ce qui précède `jobs:`, hérité par chacun.
const jobs = readdirSync('.github/workflows')
  .filter((name) => name.endsWith('.yml'))
  .flatMap((name) => {
    const [head, body = ''] = read(name).split(/^jobs:\n/m);
    return body
      .split(/^ {2}(?=[\w-]+:\n)/m)
      .filter((block) => /^[\w-]+:\n/.test(block))
      .map((block) => ({ id: `${name}:${block.split(':')[0]}`, head, block }));
  });
// Accès au jeton : référence directe, ou transmission de tous les secrets.
const TOKEN_ACCESS = /CLOUDFLARE_API_TOKEN_PAGES|secrets:\s*inherit|toJSON\(\s*secrets\s*\)/i;
const holders = jobs.filter(({ head, block }) => TOKEN_ACCESS.test(head + block));
// Toute commande d'un gestionnaire de paquets, quel que soit l'ordre de ses options.
const PACKAGE_MANAGER = /(?<![\w./-])(?:npm|npx|yarn|pnpm|bunx?|pip3?)\b(?!:).*/g;
const commandsOf = (block) => block.replace(/^\s*#.*$/gm, '');

describe('isolation du jeton Pages (#489)', () => {
  it('seuls les deux jobs d’envoi y ont accès', () => {
    expect(holders.map(({ id }) => id).sort()).toEqual([
      'ci.yml:pages-preview',
      'deploy.yml:pages',
    ]);
  });

  it.each(holders)('$id : aucune installation avec scripts, aucun build', ({ block }) => {
    const commands = commandsOf(block);
    expect(commands.match(PACKAGE_MANAGER)).toEqual(['npm ci --prefix worker --ignore-scripts']);
    // Une action locale pourrait installer sans que ce test le voie.
    expect(commands).not.toMatch(/uses: \.\//);
  });

  it.each(holders)('$id : ne restaure aucun cache', ({ block }) => {
    // setup-node restaure le cache npm par défaut quand package.json déclare packageManager.
    expect(block.match(/uses: actions\/setup-node@/g)).toHaveLength(1);
    expect(block).toContain('package-manager-cache: false');
    expect(commandsOf(block)).not.toMatch(/(?<!-)\bcache:|actions\/cache/);
  });

  it.each(holders)('$id : part de l’artefact construit et testé', ({ block }) => {
    expect(block).toMatch(/needs: e2e\n/);
    expect(block).toMatch(/actions\/download-artifact@.*\n(?:.*\n)*? +name: site\n +path: dist\n/);
    expect(block.match(/pages deploy \S+/g)).toEqual(['pages deploy dist']);
  });

  it('la preview ne peut pas viser la production', () => {
    expect(preview.match(/--branch.*/g)).toEqual(['--branch "pr-$PR_NUMBER"']);
  });

  it('la preview exécute le Wrangler de la branche de base, pas celui de la PR', () => {
    expect(preview).toContain('ref: ${{ github.event.pull_request.base.sha }}');
    expect(preview).not.toContain('pull_request.head');
  });
});

describe.each([
  ['preview de PR (ci.yml)', preview],
  ['production (deploy.yml)', production],
])('Cloudflare Pages : %s', (_label, job) => {
  it('ne met le secret que dans l’environnement', () => {
    expect(job).toContain('CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN_PAGES }}');
    expect(job).not.toMatch(/run: .*\$\{\{\s*(?:secrets|github\.event)\./);
  });

  it('envoie l’artefact testé avec le Wrangler épinglé du Worker', () => {
    expect(job).toMatch(/needs: e2e\n/);
    expect(job).toContain('name: site');
    expect(job).toContain('npm ci --prefix worker --ignore-scripts');
    expect(job).toContain(
      './worker/node_modules/.bin/wrangler pages deploy dist --project-name paulperigault',
    );
  });
});

describe('preview de PR', () => {
  it('se saute proprement sans secret (PR de fork ou de Dependabot)', () => {
    expect(preview).toContain("secrets.CLOUDFLARE_API_TOKEN_PAGES != ''");
    const steps = preview.split('\n      - ').filter((step) => !step.includes('id: gate'));
    for (const step of steps.slice(1)) expect(step).toContain("steps.gate.outputs.ready == 'true'");
  });

  it('publie la branche pr-<n> et passe Lighthouse sur la preview avec les budgets du dépôt', () => {
    expect(preview).toContain("if: github.event_name == 'pull_request'");
    expect(preview).toContain('--branch "pr-$PR_NUMBER"');
    expect(lighthouse).toContain('needs: pages-preview\n');
    expect(lighthouse).toContain("if: needs.pages-preview.outputs.url != ''");
    expect(lighthouse).toContain('node scripts/lighthouse-preview-config.mjs');
    expect(lighthouse).toMatch(/treosh\/lighthouse-ci-action@[0-9a-f]{40} # v?\d/);
  });

  it('fait partie du check requis `ci`', () => {
    for (const job of ['pages-preview,', 'pages-preview-lighthouse,']) {
      expect(jobOf(read('ci.yml'), 'ci')).toContain(job);
    }
  });
});

describe('production', () => {
  it('exige le secret depuis la bascule : jamais sauté en silence (#208)', () => {
    expect(production).not.toContain('steps.gate');
    expect(production).toContain('node scripts/indexnow.mjs');
  });

  it('déploie la branche de production `main` du projet', () => {
    expect(production).toContain('--branch main');
    expect(production).toContain('ref: main');
  });
});
