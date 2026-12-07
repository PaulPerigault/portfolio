// Le dépôt visé par une fusion doit être, de façon certaine, celui de la session. Tout ce qui rend
// la cible différente ou indécidable est refusé : dépôt nommé, répertoire du shell, changement de
// répertoire ou de configuration dans la même commande, variable, ligne continuée, option groupée.
import { mergeInvocations, SHELL, stripPrefix, tokensOf } from './pr-merge-guard.mjs';
import { repoName } from './pr-merge-context.mjs';
import { segmentsOf } from './shell-segments.mjs';

const CONTINUATION = /[\\`]\r?\n/;
const MOVES = /^(?:cd|chdir|sl|pushd|popd|set-location|push-location|pop-location)$/i;
const RECONFIGURES = /^(?:git (?:remote|config)|gh (?:repo|config|alias))$/i;
const ENVIRONMENT = /GH_REPO|GH_HOST|GH_CONFIG_DIR|GIT_DIR|GIT_WORK_TREE|GIT_CONFIG/i;
// `-sR o/r` : `-R` caché dans un groupe d'options courtes. `env -C`, `sudo -D` : autre répertoire.
const GROUPED_REPO = /^-[A-Za-z]+R/;
const CHDIR_FLAG = /^(?:-C|-D|--chdir)/;
const INDIRECT = /^[$@%]/;
const TEXT_FLAGS = new Set(['-t', '--subject', '-b', '--body', '-F', '--body-file']);
const REPO_FLAGS = new Set(['-R', '--repo']);

/** Sous-commandes, shells imbriqués compris. */
const allSegments = (command) =>
  segmentsOf(command).flatMap((segment) => {
    const tokens = tokensOf(segment);
    stripPrefix(tokens);
    const nested = SHELL.test(tokens[0] ?? '') ? tokens.slice(1).flatMap(allSegments) : [];
    return [segment, ...nested];
  });

const changesContext = (segment) => {
  const raw = tokensOf(segment);
  if (raw.some((token) => CHDIR_FLAG.test(token)) && /\b(?:env|sudo)\b/.test(segment)) return true;
  const tokens = [...raw];
  stripPrefix(tokens);
  if (MOVES.test(tokens[0] ?? '') || RECONFIGURES.test(tokens.slice(0, 2).join(' '))) return true;
  // `GH_REPO=o/r gh pr merge` est lu comme un dépôt nommé ; ailleurs, la variable est refusée.
  return ENVIRONMENT.test(segment) && mergeInvocations(segment).length === 0;
};

/** Valeurs de `--repo` et URL citées, ou null si un argument est indécidable. */
const namedRepos = (args) => {
  const named = [];
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (REPO_FLAGS.has(token)) named.push(args[(i += 1)] ?? '');
    else if (TEXT_FLAGS.has(token)) i += 1;
    else if (GROUPED_REPO.test(token) || INDIRECT.test(token)) return null;
    else if (token.includes('://')) named.push(token);
  }
  return named;
};

const targetsSession = (args, session) =>
  namedRepos(args)?.every((value) => repoName(value) === session) ?? false;

const environmentMatches = (env, session) =>
  (!env.GH_REPO || repoName(env.GH_REPO) === session) &&
  (!env.GH_HOST || env.GH_HOST.toLowerCase() === 'github.com');

/** Ce qui, hors des arguments de la fusion, empêche d'affirmer la cible. */
const contextProblem = (command, { session, shell, env }) => {
  if (!session) return 'dépôt de la session illisible';
  if (!shell?.length || shell.some((repo) => repo !== session)) {
    return `le répertoire courant ne vise pas seulement ${session}`;
  }
  if (!environmentMatches(env, session)) return 'GH_REPO ou GH_HOST vise un autre dépôt';
  if (CONTINUATION.test(command)) return 'commande continuée sur plusieurs lignes';
  return allSegments(command).some(changesContext)
    ? 'la commande change de répertoire, de dépôt ou de configuration'
    : null;
};

/**
 * @param {string} command commande Bash ou PowerShell
 * @param {import('./pr-merge-context.mjs').MergeContext} context dépôts lus hors de la commande
 * @returns {string | null} raison du refus, ou null si la cible est le dépôt de la session
 */
export function targetRefusal(command, context) {
  const merges = mergeInvocations(command);
  if (merges.length === 0) return null;
  const { session } = context;
  const problem =
    contextProblem(command, context) ??
    (merges.every((args) => targetsSession(args, session))
      ? null
      : `la cible n'est pas, de façon certaine, ${session}`);
  return problem ? `Fusion refusée : ${problem}.` : null;
}
