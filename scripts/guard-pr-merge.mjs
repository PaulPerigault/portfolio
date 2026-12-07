// Hook PreToolUse de Claude Code (Bash et PowerShell) : toute commande `gh pr merge` n'est acceptée
// que si la base réelle de la PR, lue par `gh pr view`, est `develop` (lib/pr-merge-policy.mjs) :
// toute fusion vers main, release-please comprise, reste au propriétaire. Code de sortie 2 = commande
// bloquée, avec la raison sur stderr. Entrée illisible ou PR illisible = blocage. Le dépôt visé doit
// être celui de la session (lib/pr-merge-target.mjs), et la PR est toujours lue dans ce dépôt.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readContext as readGitContext } from './lib/pr-merge-context.mjs';
import { mergeInvocations, mergeRefusal } from './lib/pr-merge-guard.mjs';
import { targetRefusal } from './lib/pr-merge-target.mjs';

const BLOCK = 2;
const GH_TIMEOUT_MS = 15_000;

const FIELDS = 'baseRefName,headRefName,isCrossRepository';

/** Base et tête de la PR lues sur GitHub, ou null si gh échoue (réseau, PR inconnue, droits). */
function readRefsWithGh(pr, repo) {
  const args = ['pr', 'view', pr, '--json', FIELDS];
  if (repo) args.push('--repo', repo);
  try {
    const out = execFileSync('gh', args, {
      encoding: 'utf8',
      timeout: GH_TIMEOUT_MS,
      stdio: 'pipe',
    });
    const view = JSON.parse(out);
    return {
      base: view.baseRefName,
      head: view.headRefName,
      crossRepository: view.isCrossRepository !== false,
    };
  } catch {
    return null;
  }
}

/** Commande de l'événement et dossier du shell, ou null si l'événement est illisible. */
const parseEvent = (rawEvent) => {
  try {
    const event = JSON.parse(rawEvent);
    return { command: event?.tool_input?.command, cwd: event?.cwd };
  } catch {
    return null;
  }
};

/** @returns {string | null} raison du refus, ou null si la commande est acceptée */
export function decide(rawEvent, readRefs = readRefsWithGh, readContext = readGitContext) {
  const event = parseEvent(rawEvent);
  if (!event) return 'Événement de hook illisible : commande refusée par prudence.';
  const { command, cwd } = event;
  if (typeof command !== 'string' || mergeInvocations(command).length === 0) return null;
  const context = readContext(cwd);
  return (
    targetRefusal(command, context) ?? mergeRefusal(command, (pr) => readRefs(pr, context.session))
  );
}

if (import.meta.main) {
  const reason = decide(readFileSync(0, 'utf8'));
  if (reason) {
    process.stderr.write(`${reason}\n`);
    process.exit(BLOCK);
  }
}
