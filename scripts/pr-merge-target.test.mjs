// Cible d'une fusion : seul le dépôt de la session est admis, tout le reste est refusé.
import { describe, expect, it } from 'vitest';
import { decide } from './guard-pr-merge.mjs';
import { readContext, repoName, reposOf } from './lib/pr-merge-context.mjs';
import { targetRefusal } from './lib/pr-merge-target.mjs';

const SESSION = 'paulperigault/portfolio';
const HERE = { session: SESSION, shell: [SESSION], env: {} };
const merge = (rest) => `gh pr merge ${rest}`;

describe('targetRefusal', () => {
  it.each([
    merge('7 --squash --delete-branch'),
    merge('7 --squash -t "feat: x" --body-file tmp/work/body.md'),
    merge('7 -R PaulPerigault/portfolio'),
    merge('https://github.com/PaulPerigault/portfolio/pull/7'),
    `GH_REPO=PaulPerigault/portfolio ${merge('7')}`,
    `git fetch && ${merge('7')} && git pull`,
    'cd ../autre && git status',
  ])('accepte : %s', (command) => {
    expect(targetRefusal(command, HERE)).toBeNull();
  });

  it.each([
    merge('7 --repo autre/depot'),
    merge('7 -Rautre/depot'),
    merge('7 -sR autre/depot'),
    merge('7 -R "$REPO"'),
    merge('7 $FLAGS'),
    merge('https://github.com/autre/depot/pull/7'),
    merge('7 -R ghe.example.com/paulperigault/portfolio'),
    `GH_REPO=autre/depot ${merge('7')}`,
    `export GH_REPO=autre/depot; ${merge('7')}`,
    `$env:GH_REPO = 'autre/depot'; ${merge('7')}`,
    `cd ../autre && ${merge('7')}`,
    `Set-Location ..\\autre; ${merge('7')}`,
    `bash -c "cd /x && ${merge('7')}"`,
    `env -C /x ${merge('7')}`,
    `git remote set-url origin https://github.com/autre/depot && ${merge('7')}`,
    `gh repo set-default autre/depot; ${merge('7')}`,
    `${merge('7')} \\\n --repo autre/depot`,
    `${merge('7')} \`\n --repo autre/depot`,
  ])('refuse : %s', (command) => {
    expect(targetRefusal(command, HERE)).toMatch(/^Fusion refusée/);
  });

  it.each([
    { ...HERE, session: null },
    { ...HERE, shell: null },
    { ...HERE, shell: [] },
    { ...HERE, shell: ['autre/depot'] },
    { ...HERE, shell: [SESSION, 'autre/depot'] },
    { ...HERE, shell: [null] },
    { ...HERE, env: { GH_REPO: 'autre/depot' } },
    { ...HERE, env: { GH_HOST: 'ghe.example.com' } },
  ])('refuse selon le contexte %o', (context) => {
    expect(targetRefusal(merge('7'), context)).toMatch(/^Fusion refusée/);
  });
});

describe('lecture du contexte', () => {
  it('reconnaît les formes d’adresse GitHub et refuse les autres', () => {
    for (const value of [
      'https://github.com/PaulPerigault/portfolio.git',
      'git@github.com:PaulPerigault/portfolio.git',
      'ssh://git@github.com/PaulPerigault/portfolio',
    ]) {
      expect(repoName(value), value).toBe(SESSION);
    }
    for (const value of ['https://gitlab.com/o/r', 'gitlab.com/o', 'D:\\depot', '']) {
      expect(repoName(value), value).toBeNull();
    }
  });

  it('lit les remotes et le dépôt par défaut de gh, null si git échoue', () => {
    const run = () =>
      'remote.origin.url https://github.com/o/r.git\nremote.origin.gh-resolved base\n' +
      'remote.upstream.gh-resolved autre/depot\n';
    expect(reposOf('/x', run)).toEqual(['o/r', 'autre/depot']);
    const fail = () => {
      throw new Error('pas un dépôt');
    };
    expect(reposOf('/x', fail)).toBeNull();
    expect(reposOf(undefined, run)).toBeNull();
    expect(readContext('/x', fail).session).toBeNull();
  });
});

describe('decide', () => {
  const toDevelop = { base: 'develop', head: 'feat/x', crossRepository: false };
  const event = (command, cwd) => JSON.stringify({ cwd, tool_input: { command } });

  it('lit la PR dans le dépôt de la session et passe le répertoire de l’événement', () => {
    const seen = [];
    const read = (pr, repo) => (seen.push(repo), toDevelop);
    const context = (cwd) => (seen.push(cwd), HERE);
    expect(decide(event(merge('7'), '/clone'), read, context)).toBeNull();
    expect(seen).toEqual(['/clone', SESSION]);
  });

  it('ne lit ni PR ni contexte sans fusion', () => {
    const never = () => {
      throw new Error('lecture inutile');
    };
    expect(decide(event('git status', '/clone'), never, never)).toBeNull();
  });
});
