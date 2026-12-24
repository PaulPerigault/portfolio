// Écrit `fallback/headers.caddy` (ignoré par git) depuis `public/_headers`, pour le Caddyfile de secours.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseHeaders, toRegex } from './lib/pages-headers.mjs';

const ROOT = join(import.meta.dirname, '..');
const ABSOLUTE = /^https?:\/\//;

/** Existe-t-il un chemin couvert par les deux motifs (`*` = n'importe quoi) ? */
function overlaps(a, b) {
  if (a === '' || b === '') return /^\**$/.test(a + b);
  if (a[0] === '*') return overlaps(a.slice(1), b) || overlaps(a, b.slice(1));
  if (b[0] === '*') return overlaps(b, a);
  return a[0] === b[0] && overlaps(a.slice(1), b.slice(1));
}

// Pages joint les valeurs de deux règles sans retrait ; Caddy remplacerait : on refuse.
// Un retrait seul est différé par Caddy jusqu'à l'envoi : il effacerait une valeur posée après.
function assertSameAsPages(rules, index) {
  const rule = rules[index];
  const earlier = rules.slice(0, index);
  const names = rule.set.map(([name]) => name);
  for (const [i, name] of names.entries()) {
    const sets = (other) => other.set.some(([n]) => n === name);
    const joined =
      names.indexOf(name) !== i ||
      (!rule.detach.includes(name) &&
        earlier.some((r) => sets(r) && overlaps(r.pattern, rule.pattern)));
    const erased = earlier.some((r) => r.detach.includes(name) && !sets(r));
    if (joined || erased) throw new Error(`${rule.pattern} : « ${name} » différerait de Pages`);
  }
}

function assertSafe(rule) {
  const names = [...rule.detach, ...rule.set.map(([name]) => name)];
  if (
    !rule.pattern.startsWith('/') ||
    /[:{}`\s]/.test(rule.pattern) ||
    names.some((name) => !/^[a-z0-9-]+$/.test(name)) ||
    rule.set.some(([, value]) => /[{}\\]/.test(value))
  ) {
    throw new Error(`Règle non prise en charge : ${rule.pattern}`);
  }
}

function block(rule, index) {
  const set = new Set(rule.set.map(([name]) => name));
  return [
    `@h${index} path_regexp \`${toRegex(rule.pattern).source}\``,
    ...rule.detach.filter((name) => !set.has(name)).map((name) => `header @h${index} -${name}`),
    ...rule.set.map(
      ([name, value]) => `header @h${index} ${name} "${value.replaceAll('"', '\\"')}"`,
    ),
  ];
}

/** @param {string} text contenu de `_headers` @returns {string} directives Caddy */
export function toCaddy(text) {
  // Les règles à adresse absolue (*.pages.dev) ne concernent pas le domaine de secours.
  const rules = parseHeaders(text).filter((rule) => !ABSOLUTE.test(rule.pattern));
  rules.forEach(assertSafe);
  rules.forEach((_, index) => assertSameAsPages(rules, index));
  return `# Généré depuis public/_headers : ne pas modifier.\n${rules.flatMap(block).join('\n')}\n`;
}

export function generate(root = ROOT) {
  if (existsSync(join(root, 'public/_redirects'))) {
    throw new Error('public/_redirects : les redirections ne sont pas reprises par le secours');
  }
  const text = readFileSync(join(root, 'public/_headers'), 'utf8');
  writeFileSync(join(root, 'fallback/headers.caddy'), toCaddy(text));
}

if (import.meta.main) generate();
