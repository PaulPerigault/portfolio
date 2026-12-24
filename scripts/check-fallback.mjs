// `npm run check:fallback` : lance Caddy sur `dist/` avec `fallback/Caddyfile` et le sonde.
// Le Caddy local crée des clés jetables dans un dossier temporaire : contrôle prévu pour la CI.
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { generate } from './fallback-headers.mjs';
import { httpProblems, tlsProblems } from './lib/fallback-checks.mjs';
import { handshake, request } from './lib/fallback-probe.mjs';
import { parseHeaders } from './lib/pages-headers.mjs';
import { reportAndExit } from './lib/report.mjs';

const CADDY_VERSION = 'v2.11.9';
const ATTEMPTS = 100;
const PAUSE_MS = 100;

async function freePort() {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  server.close();
  return port;
}

function startCaddy(data, ports) {
  const env = {
    ...process.env,
    XDG_DATA_HOME: data,
    XDG_CONFIG_HOME: data,
    FALLBACK_ISSUER: 'local_certs',
    FALLBACK_EXTRA_OPTIONS: 'skip_install_trust\n\tdefault_bind 127.0.0.1',
    FALLBACK_SITE: 'localhost',
    FALLBACK_REDIRECTS: 'www.localhost',
    FALLBACK_ROOT: 'dist',
    FALLBACK_HTTP_PORT: String(ports.http),
    FALLBACK_HTTPS_PORT: String(ports.https),
  };
  const options = { env, stdio: ['ignore', 'inherit', 'inherit'] };
  return spawn('caddy', ['run', '--config', 'fallback/Caddyfile'], options);
}

async function waitFor(caddy, data, port) {
  for (let attempt = 0; attempt < ATTEMPTS && caddy.exitCode === null; attempt += 1) {
    try {
      const ca = readFileSync(join(data, 'caddy/pki/authorities/local/root.crt'));
      await handshake({ port, ca });
      await handshake({ port, ca }, { servername: 'www.localhost' });
      return { port, ca };
    } catch {
      await sleep(PAUSE_MS);
    }
  }
  throw new Error('Caddy ne répond pas');
}

function samplePaths() {
  const first = (dir) => `/${dir}/${readdirSync(join('dist', dir)).sort()[0]}`;
  const pages = ['/fr/', '/en/', '/fr/index.md', '/llms.txt'];
  return [...pages, first('_astro'), first('image/badges')];
}

async function probe(server) {
  const site = {
    request: (path, host) => request(server, path, host),
    rules: parseHeaders(readFileSync('public/_headers', 'utf8')),
    read: (file) => readFileSync(join('dist', file), 'utf8'),
    paths: samplePaths(),
  };
  const tls = await tlsProblems((options) => handshake(server, options));
  return [...tls, ...(await httpProblems(site))];
}

async function run() {
  const version = execFileSync('caddy', ['version'], { encoding: 'utf8' });
  if (!version.startsWith(CADDY_VERSION)) throw new Error(`Caddy ${CADDY_VERSION} : ${version}`);
  generate();
  const data = mkdtempSync(join(tmpdir(), 'fallback-'));
  const ports = { http: await freePort(), https: await freePort() };
  const caddy = startCaddy(data, ports);
  const closed = new Promise((resolve) => caddy.once('close', resolve));
  try {
    return await probe(await waitFor(caddy, data, ports.https));
  } finally {
    caddy.kill();
    await closed;
    rmSync(data, { recursive: true, force: true });
  }
}

reportAndExit('check-fallback', await run(), 'check-fallback: OK');
