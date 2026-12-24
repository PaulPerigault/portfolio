// Mesure TLS et en-têtes par testssl.sh, dans une image épinglée par empreinte : un conteneur par
// hôte, qui écrit son rapport JSON sur la sortie standard.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

export const IMAGE =
  'ghcr.io/testssl/testssl.sh:3.2@sha256:58f2a1aeca252dbc41b2cac0b04ddda1819ffcadbc60bc873f27b29eb61692dd';

const SCRIPT =
  'testssl.sh --quiet --color 0 --warnings batch --ip one -p -f -S -h --jsonfile /tmp/o.json "$0" >/dev/null 2>&1; cat /tmp/o.json';
const TIMEOUT_MS = 5 * 60_000;
const MAX_BYTES = 16 * 1024 * 1024;

/** Constats indexés par `id` ; un rapport illisible ou vide est une erreur. */
export function parseReport(text) {
  let entries;
  try {
    entries = JSON.parse(text);
  } catch {
    throw new Error('rapport testssl.sh illisible');
  }
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('rapport testssl.sh vide');
  }
  return new Map(entries.map((entry) => [entry.id, entry]));
}

export async function scanHost(host, run = promisify(execFile)) {
  // `--init` : le signal du délai dépassé arrête aussi le conteneur.
  const args = ['run', '--rm', '--init', '--entrypoint', 'sh', IMAGE, '-c', SCRIPT, host];
  const { stdout } = await run('docker', args, { timeout: TIMEOUT_MS, maxBuffer: MAX_BYTES });
  return parseReport(stdout);
}
