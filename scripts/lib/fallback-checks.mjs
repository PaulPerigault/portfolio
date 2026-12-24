// Ce que le site de secours doit garantir, avec les sondes injectées (testé sans Caddy).
import { headersFor } from './pages-headers.mjs';

const REFUSED = /^ERR_SSL_/;

/** Écarts entre les en-têtes reçus et ceux que Pages servirait pour `path`. */
export function headerProblems(rules, path, received) {
  const expected = headersFor(rules, path);
  const names = new Set(rules.flatMap((rule) => rule.set.map(([name]) => name)));
  return (
    [...names]
      // Sans règle, le type de contenu vient du serveur de fichiers, comme chez Pages.
      .filter((name) => expected.has(name) || name !== 'content-type')
      .filter((name) => received[name] !== expected.get(name))
      .map((name) => `${path} : ${name} = ${received[name]} (attendu : ${expected.get(name)})`)
  );
}

// Seule une alerte TLS vaut refus : un port fermé ne prouve rien.
async function refused(handshake, options, label) {
  try {
    await handshake(options);
    return [`${label} : accepté`];
  } catch (error) {
    return REFUSED.test(error.code) ? [] : [`${label} : ${error.message}`];
  }
}

export async function tlsProblems(handshake) {
  const hybrid = { minVersion: 'TLSv1.3', ecdhCurve: 'X25519MLKEM768' };
  const { protocol, curve } = await handshake(hybrid);
  return [
    ...(protocol === 'TLSv1.3' ? [] : [`protocole négocié : ${protocol}`]),
    ...(curve === 'secp384r1' ? [] : [`clé du certificat : ${curve}`]),
    ...(await refused(handshake, { maxVersion: 'TLSv1.2' }, 'TLS 1.2')),
    ...(await refused(handshake, { ecdhCurve: 'P-256' }, 'client P-256 seul')),
  ];
}

async function pageProblems({ request, rules, read }, path, status, file) {
  const response = await request(path);
  return [
    ...(response.status === status ? [] : [`${path} : statut ${response.status}`]),
    ...(!file || response.body === read(file) ? [] : [`${path} : corps différent de ${file}`]),
    ...headerProblems(rules, path, response.headers),
  ];
}

async function redirectProblems(request, [host, path], [status, location]) {
  const response = await request(path, host);
  const ok = response.status === status && response.headers.location === location;
  return ok ? [] : [`${host}${path} : ${response.status} ${response.headers.location}`];
}

/** @param {{ request: Function, rules: object[], read: Function, paths: string[] }} site */
export async function httpProblems(site) {
  const problems = [];
  for (const path of site.paths) problems.push(...(await pageProblems(site, path, 200)));
  for (const path of ['/inconnu/', '/fr/inconnu/', '/_headers', '/_redirects']) {
    problems.push(...(await pageProblems(site, path, 404, '404.html')));
  }
  const slash = [308, '/fr/'];
  const apex = [301, 'https://localhost/fr/?a=1'];
  return [
    ...problems,
    ...(await redirectProblems(site.request, ['localhost', '/fr'], slash)),
    ...(await redirectProblems(site.request, ['www.localhost', '/fr/?a=1'], apex)),
  ];
}
