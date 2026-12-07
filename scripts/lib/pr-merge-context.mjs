// Dépôts lus hors de la commande de fusion : celui de la session (le clone qui porte ce hook) et
// ceux que `gh` peut viser depuis le répertoire du shell. Une lecture impossible donne null.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { withoutGitEnv } from './git-env.mjs';

const SESSION_DIR = resolve(import.meta.dirname, '../..');
const GIT_TIMEOUT_MS = 5000;
const REMOTE_KEYS = '^remote\\..*\\.(url|gh-resolved)$';
const REPO =
  /^(?:(?:https:\/\/|ssh:\/\/git@|git@)?github\.com[/:])?([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/pull\/\d+.*|\/)?$/i;

/** @typedef {{ session: string | null, shell: (string | null)[] | null,
 *   env: Record<string, string | undefined> }} MergeContext */

/** `owner/repo` en minuscules d'un nom, d'une adresse de dépôt ou d'une URL de PR GitHub. */
export const repoName = (value) => {
  const match = REPO.exec(value ?? '');
  // `host.tld/owner` sans hôte github.com est une autre forge, pas un `owner/repo`.
  return match && !match[1].includes('.') ? `${match[1]}/${match[2]}`.toLowerCase() : null;
};

const git = (cwd, args) =>
  execFileSync('git', ['-C', cwd, ...args], {
    encoding: 'utf8',
    timeout: GIT_TIMEOUT_MS,
    stdio: 'pipe',
    env: withoutGitEnv(),
  });

/** Dépôts nommés par les remotes (et `gh repo set-default`) d'un dossier. */
export function reposOf(cwd, run = git) {
  if (!cwd) return null;
  try {
    return run(cwd, ['config', '--get-regexp', REMOTE_KEYS])
      .split('\n')
      .filter(Boolean)
      .map((line) => line.slice(line.indexOf(' ') + 1).trim())
      .filter((value) => value !== 'base')
      .map(repoName);
  } catch {
    return null;
  }
}

/** @returns {MergeContext} */
export function readContext(cwd, run = git) {
  let session;
  try {
    session = repoName(run(SESSION_DIR, ['remote', 'get-url', 'origin']).trim());
  } catch {
    session = null;
  }
  return { session, shell: reposOf(cwd, run), env: process.env };
}
