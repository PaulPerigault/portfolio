// Valeurs attendues en DNS, lues dans le code OpenTofu : une seule source.
const required = (match, what) => {
  if (!match) throw new Error(`${what} introuvable`);
  return match[1];
};

export const normalizeCaa = (value) => value.replace(/\s*;\s*/g, ';').trim();

/** Liste par défaut de `var.authorities` (infra/modules/dns-caa/variables.tf). */
export function caaAuthorities(variables) {
  const list = required(
    variables.match(/variable "authorities" \{[\s\S]*?default\s*=\s*\[([\s\S]*?)\]/),
    'liste CAA',
  );
  return [...list.matchAll(/"([^"]+)"/g)].map(([, value]) => normalizeCaa(value));
}

export const dmarcOf = (record) => record.match(/;\s*p=(none|quarantine|reject)\s*(;|$)/)?.[1];

const STRENGTH = ['none', 'quarantine', 'reject'];

/** Ce qui rend un DMARC valide plus faible que `policy` : `p`, `sp` (sous-domaines) ou `pct`. */
export function dmarcWeakness(record, policy) {
  const tag = (name) => record.match(new RegExp(`;\\s*${name}=([^;\\s]+)`))?.[1];
  const expected = STRENGTH.indexOf(policy);
  const weak = ['p', 'sp']
    .filter((name) => tag(name) && STRENGTH.indexOf(tag(name)) < expected)
    .map((name) => `${name}=${tag(name)}, attendu p=${policy}`);
  const pct = tag('pct') ?? '100';
  return pct === '100' ? weak : [...weak, `pct=${pct}, attendu 100`];
}

const policy = (match, what) => required([null, dmarcOf(required(match, what))], what);

/** `.dev` : argument `dmarc_policy` de infra/main.tf. */
export const devDmarc = (main) =>
  policy(main.match(/^\s*dmarc_policy\s*=\s*"([^"]+)"/m), 'DMARC du .dev');

/** `.fr` : défaut de `var.dmarc_policy` (infra/modules/zone-fr/variables.tf). */
export const frDmarc = (variables) =>
  policy(
    variables.match(/variable "dmarc_policy" \{[\s\S]*?default\s*=\s*"([^"]+)"/),
    'DMARC du .fr',
  );
