// Client DNS UDP contre un serveur de la boucle locale : perte de paquet, réponse illisible, silence.
import { createSocket } from 'node:dgram';
import { afterEach, expect, it } from 'vitest';
import { udpQuery } from './lib/dns-udp.mjs';

let server;
afterEach(() => server.close());

/** Répond au n-ième essai avec `reply(n, question)` ; rien si elle rend `undefined`. */
const listen = async (reply) => {
  server = createSocket('udp4');
  let count = 0;
  server.on('message', (question, from) => {
    const answer = reply((count += 1), question);
    if (answer) server.send(answer, from.port, from.address);
  });
  await new Promise((resolve) => server.bind(0, '127.0.0.1', resolve));
  return { port: server.address().port, timeout: 100 };
};
// Réponse vide valable : l'en-tête et la question reçus, avec le bit QR.
const empty = (question) => {
  const answer = Buffer.from(question);
  answer[2] |= 0x80;
  return answer;
};

it('redemande après un paquet perdu', async () => {
  const options = await listen((n, question) => (n < 3 ? undefined : empty(question)));
  await expect(udpQuery('127.0.0.1', 'example.org', 'A', options)).resolves.toMatchObject({
    rcode: 0,
  });
});

it.each([
  ['une réponse illisible', () => Buffer.from([1])],
  ['un silence', () => undefined],
])('rejette sans arrêter le processus : %s', async (_, reply) => {
  const options = await listen(reply);
  await expect(udpQuery('127.0.0.1', 'example.org', 'A', options)).rejects.toThrow(
    /^127\.0\.0\.1 : /,
  );
});
