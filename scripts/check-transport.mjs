// `npm run check:transport` : TLS, certificats, en-têtes (testssl.sh dans Docker) et DNS des deux
// zones. Lecture seule, sans secret. Code 1 au moindre échec ; les écarts connus
// (lib/transport-gaps.mjs) restent des avertissements jusqu'à leur date limite.
//   npm run check:transport
//   npm run check:transport -- --report   ouvre aussi une issue (GITHUB_TOKEN, GITHUB_REPOSITORY)
import { Resolver } from 'node:dns/promises';
import { readFileSync } from 'node:fs';
import { HOSTS } from './lib/cert-chain.mjs';
import { udpQuery } from './lib/dns-udp.mjs';
import { openIssueOnce } from './lib/github-issue.mjs';
import { scanHost } from './lib/testssl.mjs';
import { RESOLVERS, checkZone } from './lib/transport-dns.mjs';
import { GAPS } from './lib/transport-gaps.mjs';
import { caaAuthorities, devDmarc, frDmarc } from './lib/transport-policy.mjs';
import { result } from './lib/transport-result.mjs';
import { checkReport } from './lib/transport-tls.mjs';
import { judge } from './lib/transport-verdict.mjs';

export const TITLE = 'Régression TLS, en-têtes ou DNS';
const LABELS = { ok: 'OK   ', warn: 'ATTENTION', fail: 'ÉCHEC' };

const checkHost = (host, scan, now) =>
  scan(host).then(
    (report) => checkReport(report, host, now),
    (error) => [result(`scan:${host}`, [error.message])],
  );

const print = ({ id, level, detail }, { log, annotate }) => {
  log(`${LABELS[level]} ${id} : ${detail}`);
  if (level === 'warn' && annotate) log(`::warning title=${id}::${detail}`);
};

/** @returns {Promise<number>} code de sortie */
export async function checkTransport({ scan, zones, dns, now, gaps, report, ...output }) {
  const groups = await Promise.all([
    ...HOSTS.map((host) => checkHost(host, scan, now)),
    ...zones.map((zone) => checkZone(zone, dns)),
  ]);
  const { results, closed } = judge(groups.flat(), gaps, now);
  for (const entry of results) print(entry, output);
  for (const line of closed) output.log(line);
  const failures = results.filter(({ level }) => level === 'fail');
  if (failures.length > 0 && report) await report(failures);
  return failures.length > 0 ? 1 : 0;
}

/** Une seule issue ouverte, qui liste les échecs. */
export async function reportIssue(github, failures, log) {
  const lines = failures.map(({ id, detail }) => `- \`${id}\` : ${detail}`);
  const body = `\`npm run check:transport\` échoue :\n\n${lines.join('\n')}`;
  const url = await openIssueOnce(github, { title: TITLE, body });
  log(url ? `Issue ouverte : ${url}` : `Issue déjà ouverte : ${TITLE}`);
}

const read = (path) => readFileSync(new URL(`../infra/${path}`, import.meta.url), 'utf8');

const productionDeps = () => {
  const resolver = new Resolver();
  resolver.setServers(RESOLVERS);
  return {
    scan: scanHost,
    zones: [
      { zone: 'paulperigault.fr', dmarc: frDmarc(read('modules/zone-fr/variables.tf')) },
      { zone: 'paulperigault.dev', dmarc: devDmarc(read('main.tf')) },
    ],
    dns: {
      resolver,
      query: udpQuery,
      authorities: caaAuthorities(read('modules/dns-caa/variables.tf')),
    },
    now: new Date(),
    gaps: GAPS,
    log: (line) => console.log(line),
    annotate: Boolean(process.env.GITHUB_ACTIONS),
  };
};

if (import.meta.main) {
  const deps = productionDeps();
  const { GITHUB_TOKEN: token = '', GITHUB_REPOSITORY: repo = '' } = process.env;
  const github = { fetch: globalThis.fetch, token, repo };
  const report = process.argv.includes('--report')
    ? (failures) => reportIssue(github, failures, deps.log)
    : undefined;
  process.exitCode = await checkTransport({ ...deps, report });
}
