// Transport UDP du client `dns-wire.mjs` : une question à un serveur précis.
import { createSocket } from 'node:dgram';
import { lookup } from 'node:dns/promises';
import { decodeResponse, encodeQuery } from './dns-wire.mjs';

const TIMEOUT_MS = 5000;

export const udpQuery = async (server, name, type) => {
  const { address } = await lookup(server, { family: 4 });
  const socket = createSocket('udp4');
  const id = Math.floor(Math.random() * 0xffff);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => (socket.close(), reject(new Error(`${server} : délai dépassé`))),
      TIMEOUT_MS,
    );
    socket.once('message', (message) => {
      clearTimeout(timer);
      socket.close();
      resolve(decodeResponse(message));
    });
    socket.send(encodeQuery(id, name, type), 53, address);
  });
};
