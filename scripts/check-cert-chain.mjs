// `npm run check:cert-chain` : la chaîne de certificats de chaque hôte ne contient aucune CA P-256.
// Simple avertissement jusqu'au 2027-01-15, échec ensuite. Une connexion impossible échoue toujours.
import { DEADLINE, checkHosts } from './lib/cert-chain.mjs';

const LABELS = { ok: 'OK   ', warn: 'ATTENTION', fail: 'ÉCHEC' };
const now = new Date();
const results = await checkHosts(now);

for (const { host, level, detail } of results) {
  console.log(`${LABELS[level]} ${host} : ${detail}`);
  if (level === 'warn' && process.env.GITHUB_ACTIONS) {
    console.log(`::warning title=${host}::${detail}`);
  }
}
if (now < DEADLINE) console.log('Une CA P-256 fera échouer ce contrôle à partir du 2027-01-16.');
process.exitCode = results.some(({ level }) => level === 'fail') ? 1 : 0;
