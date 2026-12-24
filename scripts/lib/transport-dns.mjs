// DNS des deux zones : CAA, DMARC, DS et validation DNSSEC. Résolveur et transport injectés.
import { TYPES } from './dns-wire.mjs';
import { dmarcOf, normalizeCaa } from './transport-policy.mjs';
import { result } from './transport-result.mjs';

// Deux exploitants distincts : 1.1.1.1 est à Cloudflare, qui sert aussi les zones.
export const RESOLVERS = ['1.1.1.1', '8.8.8.8'];
const STRENGTH = ['none', 'quarantine', 'reject'];

/** Liste vide pour les seuls codes d'absence : toute autre erreur reste un échec. */
const orEmpty = (codes, lookup) =>
  lookup.catch((error) => {
    if (codes.includes(error.code)) return [];
    throw error;
  });

async function caaResults(zone, resolver, authorities) {
  const records = await orEmpty(['ENODATA'], resolver.resolveCaa(zone));
  if (!records.some((record) => record.issue ?? record.issuewild)) {
    return [result(`caa-absent:${zone}`, ['aucun CAA publié'])];
  }
  const expected = [...authorities].sort().join(', ');
  const problems = ['issue', 'issuewild'].flatMap((tag) => {
    const values = records.filter((r) => r[tag] !== undefined).map((r) => normalizeCaa(r[tag]));
    const found = [...new Set(values)].sort().join(', ');
    return found === expected ? [] : [`${tag} : ${found || 'vide'} (attendu : ${expected})`];
  });
  return [result(`caa-absent:${zone}`, []), result(`caa-list:${zone}`, problems)];
}

async function dmarcResults(zone, resolver, policy) {
  const txt = await orEmpty(['ENODATA', 'ENOTFOUND'], resolver.resolveTxt(`_dmarc.${zone}`));
  const records = txt.map((chunks) => chunks.join('')).filter((r) => r.startsWith('v=DMARC1'));
  if (records.length === 0) return [result(`dmarc-absent:${zone}`, ['aucun DMARC'])];
  const present = result(`dmarc-absent:${zone}`, []);
  const found = records.length === 1 ? dmarcOf(records[0]) : undefined;
  if (!found) return [present, result(`dmarc-invalid:${zone}`, [records.join(' | ')])];
  const weak = STRENGTH.indexOf(found) < STRENGTH.indexOf(policy);
  return [present, result(`dmarc-weak:${zone}`, weak ? [`p=${found}, attendu p=${policy}`] : [])];
}

async function dnssecResults(zone, query) {
  const ask = (type) => Promise.all(RESOLVERS.map((server) => query(server, zone, type)));
  const ds = await ask('DS');
  const failed = RESOLVERS.filter((_, i) => ds[i].rcode !== 0);
  if (failed.length > 0) throw new Error(`réponse DS en erreur : ${failed.join(', ')}`);
  const without = RESOLVERS.filter((_, i) => !ds[i].answer.some((r) => r.type === TYPES.DS));
  const published = result(
    `dnssec-ds:${zone}`,
    without.map((server) => `aucun DS vu par ${server}`),
  );
  if (without.length === RESOLVERS.length) return [published];
  // Le bit AD d'une réponse DS vient de la zone parente : c'est un nom de la zone qu'il faut valider.
  const a = await ask('A');
  const invalid = RESOLVERS.filter((_, i) => a[i].rcode !== 0 || !a[i].ad);
  const validated = result(
    `dnssec-ad:${zone}`,
    invalid.map((server) => `non validé par ${server}`),
  );
  return [published, validated];
}

/** Un contrôle impossible échoue sans masquer les autres. */
export async function checkZone({ zone, dmarc }, { resolver, query, authorities }) {
  const guard = (name, promise) =>
    promise.catch((error) => [result(`${name}-lookup:${zone}`, [error.message])]);
  const groups = await Promise.all([
    guard('caa', caaResults(zone, resolver, authorities)),
    guard('dmarc', dmarcResults(zone, resolver, dmarc)),
    guard('dnssec', dnssecResults(zone, query)),
  ]);
  return groups.flat();
}
