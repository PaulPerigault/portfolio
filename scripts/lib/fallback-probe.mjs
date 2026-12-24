// Sondes du site de secours : poignée de main TLS et requêtes HTTPS vers Caddy en local.
import { get } from 'node:https';
import { connect } from 'node:tls';

const TIMEOUT_MS = 5000;
const HOST = '127.0.0.1';

/** Poignée de main : protocole et courbe de la clé du certificat, ou rejet. */
export function handshake({ port, ca }, options = {}) {
  return new Promise((resolve, reject) => {
    const socket = connect({ host: HOST, port, ca, servername: 'localhost', ...options }, () => {
      const { asymmetricKeyDetails } = socket.getPeerX509Certificate().publicKey;
      resolve({ protocol: socket.getProtocol(), curve: asymmetricKeyDetails.namedCurve });
      socket.end();
    });
    socket.on('error', reject);
    socket.setTimeout(TIMEOUT_MS, () => socket.destroy(new Error('délai dépassé')));
  });
}

/** @returns {Promise<{ status: number, headers: object, body: string }>} */
export function request({ port, ca }, path, host = 'localhost') {
  return new Promise((resolve, reject) => {
    const options = { host: HOST, port, path, ca, servername: host, headers: { host } };
    const req = get({ ...options, agent: false }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () =>
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        }),
      );
    });
    req.on('error', reject);
    req.setTimeout(TIMEOUT_MS, () => req.destroy(new Error('délai dépassé')));
  });
}
