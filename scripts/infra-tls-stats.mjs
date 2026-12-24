// Mesure, en lecture seule, la part de TLS 1.2 par hôte et par client sur les 7 derniers jours UTC
// complets (statistiques Cloudflare échantillonnées) et applique la règle de scripts/lib/tls-stats.mjs.
// Jeton à part, de courte durée (« Analytics Read » et « Zone Read »), lu dans l'environnement
// seulement et jamais écrit : docs/infra.md §3.
//   npm run infra:tls-stats
import { cloudflareGet } from './lib/cloudflare-api.mjs';
import { runCli } from './lib/infra-cli.mjs';
import { hostReport, summarize } from './lib/tls-stats.mjs';

const ZONES = ['paulperigault.fr', 'paulperigault.dev'];
const GRAPHQL = 'https://api.cloudflare.com/client/v4/graphql';
const DAYS = 7;
const DAY_MS = 86_400_000;
const LIMIT = 5000;
const QUERY = `query ($zone: string!, $start: Time!, $end: Time!) {
  viewer {
    zones(filter: { zoneTag: $zone }) {
      httpRequestsAdaptiveGroups(
        limit: ${LIMIT}
        orderBy: [count_DESC]
        filter: { datetime_geq: $start, datetime_lt: $end, requestSource: "eyeball" }
      ) {
        count
        dimensions { clientRequestHTTPHost clientSSLProtocol userAgent }
      }
    }
  }
}`;

const readToken = (env) => {
  const token = env.CLOUDFLARE_ANALYTICS_TOKEN?.trim();
  // Un caractère interdit dans un en-tête ferait citer le jeton par l'erreur de `fetch`.
  if (!token || !/^[\x21-\x7e]+$/.test(token))
    throw new Error(
      'CLOUDFLARE_ANALYTICS_TOKEN absente ou illisible dans l’environnement (docs/infra.md §3).',
    );
  return token;
};

// L'API accepte une journée au plus par requête sur l'offre gratuite.
const fullDays = (now) => {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const iso = (time) => new Date(time).toISOString().replace('.000Z', 'Z');
  return Array.from({ length: DAYS }, (_, i) => {
    const start = midnight - (DAYS - i) * DAY_MS;
    return { start: iso(start), end: iso(start + DAY_MS) };
  });
};

// GraphQL répond 200 même en cas d'échec : seul `errors` le dit.
const groupsOf = ({ data, errors }, token) => {
  if (errors?.length) {
    const messages = errors.map((error) => error.message).join(' ; ');
    throw new Error(`API Cloudflare (GraphQL) : ${messages.replaceAll(token, '***')}`);
  }
  const groups = data?.viewer?.zones?.[0]?.httpRequestsAdaptiveGroups;
  if (!groups) throw new Error('API Cloudflare (GraphQL) : zone absente de la réponse.');
  return groups;
};

const readDay = async (deps, token, zone, day) => {
  const response = await deps.fetch(GRAPHQL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { zone, ...day } }),
  });
  if (!response.ok) throw new Error(`API Cloudflare : ${response.status} sur /graphql.`);
  const groups = groupsOf(await response.json(), token);
  return groups.map(({ count, dimensions }) => ({
    count,
    host: dimensions.clientRequestHTTPHost,
    protocol: dimensions.clientSSLProtocol,
    agent: dimensions.userAgent,
  }));
};

const readZone = async (deps, token, name, days) => {
  const [zone] = await cloudflareGet(deps.fetch, token, `/zones?name=${name}`);
  if (!zone)
    throw new Error(`Zone ${name} introuvable : le jeton doit avoir « Zone Read » dessus.`);
  const rows = [];
  const truncated = [];
  for (const day of days) {
    const dayRows = await readDay(deps, token, zone.id, day);
    const cut = dayRows.length === LIMIT;
    if (cut) truncated.push(`${name} ${day.start.slice(0, 10)}`);
    rows.push(...dayRows.map((row) => ({ ...row, cut })));
  }
  return { rows, truncated };
};

/** @returns {Promise<number>} */
export async function tlsStats(deps, now = new Date()) {
  const token = readToken(deps.env);
  const days = fullDays(now);
  const zones = [];
  for (const name of ZONES) zones.push(await readZone(deps, token, name, days));
  const hosts = summarize(zones.flatMap((zone) => zone.rows));
  const truncated = zones.flatMap((zone) => zone.truncated);

  deps.log(`Du ${days[0].start} au ${days.at(-1).end} (exclu).`);
  deps.log('Comptes estimés par Cloudflare (échantillonnage). Un user agent peut être imité.');
  if (truncated.length > 0)
    deps.log(
      `ATTENTION : totaux tronqués à ${LIMIT} lignes (${truncated.join(', ')}). Aucun refus proposé sur ces hôtes.`,
    );
  if (hosts.length === 0) deps.log('Aucune requête sur la période : données insuffisantes.');
  for (const line of hosts.flatMap(hostReport)) deps.log(line);
  return 0;
}

if (import.meta.main) await runCli(tlsStats);
