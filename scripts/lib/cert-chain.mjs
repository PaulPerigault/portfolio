// Chaîne de certificats servie aux visiteurs : aucune autorité (CA) en P-256. Windows cesse de s'y
// fier le 2027-02-23, Chrome, Edge et Apple le 2027-03-15. Cloudflare réémet ses certificats en
// P-384 d'ici au 2027-01-15 : avant cette date un écart est signalé, ensuite il fait échouer.
import { X509Certificate } from 'node:crypto';
import { connect } from 'node:tls';

/** Tous les hôtes proxifiés des deux zones : chacun peut avoir son propre certificat. */
export const HOSTS = [
  'paulperigault.fr',
  'www.paulperigault.fr',
  'paulperigault.dev',
  'www.paulperigault.dev',
  'design.paulperigault.dev',
  'contact.paulperigault.dev',
];

/** Premier instant où une CA P-256 est refusée : le lendemain du 15 janvier 2027, UTC. */
export const DEADLINE = new Date('2027-01-16T00:00:00Z');

const P256 = 'prime256v1';
const TIMEOUT_MS = 10_000;

/**
 * Certificat du serveur puis ses émetteurs, jusqu'à la racine du magasin de confiance.
 * `peer` vient de `getPeerCertificate(true)` : `getPeerX509Certificate()` omet une racine que le
 * serveur n'envoie pas.
 */
export function chainOf(peer) {
  const chain = [];
  for (let cert = peer; cert?.raw; cert = cert.issuerCertificate) {
    const parsed = new X509Certificate(cert.raw);
    if (chain.some((seen) => seen.fingerprint256 === parsed.fingerprint256)) break;
    chain.push(parsed);
  }
  return chain;
}

/**
 * @param {import('node:crypto').X509Certificate[]} chain
 * @returns {{ level: 'ok' | 'warn' | 'fail', detail: string }}
 */
export function checkChain(chain, now) {
  const authorities = chain.slice(1);
  // Sans CA visible, le contrôle ne prouverait rien.
  if (authorities.length === 0) return { level: 'fail', detail: 'aucune CA dans la chaîne reçue' };
  const name = (cert) => cert.subject.split('\n').at(-1);
  const weak = authorities.filter(
    (cert) => cert.publicKey.asymmetricKeyDetails?.namedCurve === P256,
  );
  const leaf = `certificat valable jusqu'au ${new Date(chain[0].validTo).toISOString().slice(0, 10)}`;
  if (weak.length === 0) {
    return { level: 'ok', detail: `${authorities.map(name).join(', ')}, ${leaf}` };
  }
  return {
    level: now >= DEADLINE ? 'fail' : 'warn',
    detail: `CA en P-256 : ${weak.map(name).join(', ')}, ${leaf}`,
  };
}

/** Chaîne servie par `host`, vérifiée par le magasin de confiance de Node. */
function fetchChain(host) {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port: 443, servername: host, timeout: TIMEOUT_MS }, () => {
      resolve(chainOf(socket.getPeerCertificate(true)));
      socket.end();
    });
    socket.once('timeout', () => socket.destroy(new Error('délai dépassé')));
    socket.once('error', reject);
  });
}

/** Un résultat par hôte ; une chaîne illisible est toujours un échec. */
export function checkHosts(now, hosts = HOSTS, fetcher = fetchChain) {
  return Promise.all(
    hosts.map((host) =>
      fetcher(host).then(
        (chain) => ({ host, ...checkChain(chain, now) }),
        (error) => ({ host, level: 'fail', detail: error.message }),
      ),
    ),
  );
}
