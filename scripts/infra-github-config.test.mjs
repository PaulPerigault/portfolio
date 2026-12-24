// Invariants de la configuration de infra/github/, lus dans les fichiers .tf : la brique a des
// blocs `import`, que `tofu test` refuse (comme la racine de infra/).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { withoutGitEnv } from './lib/git-env.mjs';

const read = (name) => readFileSync(`infra/github/${name}`, 'utf8');
const repository = read('repository.tf');
const protections = read('protections.tf');

describe('infra/github', () => {
  it('protège le dépôt : prevent_destroy et archive_on_destroy', () => {
    const block =
      /resource "github_repository" "portfolio" \{[\s\S]*?\n\}/.exec(repository)?.[0] ?? '';
    expect(block).toMatch(/archive_on_destroy\s*=\s*true/);
    expect(block).toMatch(/lifecycle \{\s*prevent_destroy\s*=\s*true/);
  });

  it('ne gère pas GitHub Pages et vérifie qu’il reste désactivé', () => {
    expect(repository).not.toMatch(/^\s*pages\s*\{/m);
    expect(repository).toMatch(/check "pages_desactive"/);
  });

  it('n’exige aucune relecture humaine (projet mené seul)', () => {
    const counts = [...protections.matchAll(/required_approving_review_count\s*=\s*(\d+)/g)];
    expect(counts.length).toBeGreaterThan(0);
    expect(counts.map(([, n]) => n)).toEqual(counts.map(() => '0'));
    expect(protections).not.toMatch(/required_reviewers|require_code_owner_reviews?\s*=\s*true/);
  });

  it('protège develop comme main : PR, checks, aucun contournement', () => {
    const re = /resource "github_repository_ruleset" "develop" \{[\s\S]*?\r?\n\}\r?\n/;
    const block = re.exec(protections)?.[0] ?? '';
    expect(block).toMatch(/pull_request \{/);
    expect(block).toMatch(/for_each = local\.required_checks/);
    expect(block).toMatch(/non_fast_forward\s*=\s*true/);
    expect(block).not.toMatch(/bypass_actors|allowed_merge_methods/);
    expect(protections).toMatch(/enforce_admins\s*=\s*each\.key == "develop"/);
    expect(protections).toMatch(/allows_force_pushes\s*=\s*false/);
  });

  it('garde les checks ci et commitlint sur les deux branches', () => {
    expect(protections).toMatch(/required_checks = \["ci", "commitlint"\]/);
    expect(protections).toMatch(/for_each = toset\(\["develop", "main"\]\)/);
  });
});

describe('infra/github, dépôt design-system (#268)', () => {
  const ds = read('design-system.tf');
  const dsProtections = read('design-system-protections.tf');
  const imports = read('imports.tf');

  it('protège le dépôt et l’adopte par import, jamais par création', () => {
    const block = /resource "github_repository" "design_system" \{[\s\S]*?\n\}/.exec(ds)?.[0] ?? '';
    expect(block).toMatch(/archive_on_destroy\s*=\s*true/);
    expect(block).toMatch(/lifecycle \{\s*prevent_destroy\s*=\s*true/);
    expect(imports).toMatch(/to\s*=\s*github_repository\.design_system\[each\.key\]/);
  });

  it('squash seul, message = corps de la PR (aucune signature d’outil)', () => {
    expect(ds).toMatch(/allow_squash_merge\s*=\s*true/);
    expect(ds).toMatch(/allow_merge_commit\s*=\s*false/);
    expect(ds).toMatch(/allow_rebase_merge\s*=\s*false/);
    expect(ds).toMatch(/squash_merge_commit_message = "PR_BODY"/);
    expect(dsProtections).toMatch(/allowed_merge_methods\s*=\s*\["squash"\]/);
  });

  it('garde main par défaut et la sort du state sans la détruire', () => {
    expect(ds).toMatch(/"github_branch_default" "design_system" \{[^}]*branch\s*=\s*"main"/);
    expect(ds).not.toMatch(/resource "github_branch" /);
    const removed = /removed \{\s*from = github_branch\.design_system_main\s*lifecycle \{/;
    expect(ds).toMatch(new RegExp(removed.source + /\s*destroy = false/.source));
    expect(dsProtections).not.toMatch(/github_branch\./);
  });

  it('autorise les seules actions tierces utilisées par le dépôt', () => {
    const list = /patterns_allowed\s*=\s*\[([^\]]*)\]/.exec(dsProtections)?.[1] ?? '';
    const actions = [...list.matchAll(/"([^"]+)@\*"/g)].map((m) => m[1]).join(' ');
    expect(actions).toBe(
      'dependabot/fetch-metadata googleapis/release-please-action ossf/scorecard-action zizmorcore/zizmor-action',
    );
  });

  it('protège main sans relecture humaine, environnements limités à main', () => {
    expect(dsProtections).toMatch(/for repo in local\.ds : "main" => repo/);
    expect(dsProtections).toMatch(/required_approving_review_count\s*=\s*0/);
    expect(dsProtections).toMatch(/\["npm-publish", "docs-deploy"\]/);
    expect(dsProtections).toMatch(/branch_pattern = "main"/);
    expect(dsProtections).toMatch(/can_admins_bypass\s*=\s*false/);
  });
});

describe('allowed-destroys.txt', () => {
  const lists = execFileSync('git', ['ls-files', '-co', '--exclude-standard', 'infra'], {
    encoding: 'utf8',
    env: withoutGitEnv(),
  })
    .split('\n')
    .filter((path) => path.endsWith('allowed-destroys.txt'));

  it('existe dans chaque brique', () => {
    expect(lists.sort()).toEqual([
      'infra/allowed-destroys.txt',
      'infra/github/allowed-destroys.txt',
      'infra/identity/allowed-destroys.txt',
      'infra/registrar/allowed-destroys.txt',
    ]);
  });

  it.each(lists)('%s ne liste jamais le dépôt GitHub', (path) => {
    const entries = readFileSync(path, 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'));
    expect(entries.filter((line) => /(?:^|\.)github_repository\./.test(line))).toEqual([]);
  });
});
