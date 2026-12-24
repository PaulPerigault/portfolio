// Transport UDP du client `dns-wire.mjs` : une question à un serveur précis.
import { createSocket } from 'node:dgram';
import { lookup } from 'node:dns/promises';
import { decodeResponse, encodeQuery } from './dns-wire.mjs';

const TIMEOUT_MS = 5000;
const ATTEMPTS = 3;

const ask = (address, name, type, { port, timeout }) => {
  const socket = createSocket('udp4');
  const id = Math.floor(Math.random() * 0xffff);
  let timer;
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('délai dépassé')), timeout);
    socket.once('error', reject);
    // `resolve` d'une fonction asynchrone : une réponse illisible devient un rejet, pas un arrêt.
    socket.once('message', (message) => resolve((async () => decodeResponse(message))()));
    socket.send(encodeQuery(id, name, type), port, address);
  }).finally(() => {
    clearTimeout(timer);
    socket.close();
  });
};

/** Trois essais : un paquet UDP perdu n'est pas une panne. */
export const udpQuery = async (server, name, type, { port = 53, timeout = TIMEOUT_MS } = {}) => {
  const { address } = await lookup(server, { family: 4 });
  let last;
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    try {
      return await ask(address, name, type, { port, timeout });
    } catch (error) {
      last = error;
    }
  }
  throw new Error(`${server} : ${last.message}`);
};
