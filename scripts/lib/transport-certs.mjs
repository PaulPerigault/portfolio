// Chaîne et expiration de chaque certificat servi (un hôte peut en avoir un ECDSA et un RSA).
import { X509Certificate } from 'node:crypto';
import { checkChain } from './cert-chain.mjs';
import { result } from './transport-result.mjs';

const MIN_DAYS = 14;
const DAY_MS = 86_400_000;

/** Suffixes des `id` : aucun avec un seul certificat, ` <hostCert#n>` avec plusieurs. */
const suffixes = (report) => {
  const count = Number(report.get('cert_numbers').finding);
  if (count === 1) return [''];
  return Array.from({ length: count || 0 }, (_, index) => ` <hostCert#${index + 1}>`);
};

const pemsOf = (report, suffix) => {
  const pems = [report.get(`cert${suffix}`)?.finding];
  for (let rank = 1; report.has(`intermediate_cert <#${rank}>${suffix}`); rank += 1) {
    pems.push(report.get(`intermediate_cert <#${rank}>${suffix}`).finding);
  }
  return pems;
};

function expiryResult(report, host, suffix, now) {
  const notAfter = report.get(`cert_notAfter${suffix}`)?.finding;
  const days = (Date.parse(`${notAfter?.replace(' ', 'T')}Z`) - now.getTime()) / DAY_MS;
  // `>=` : une date absente ou illisible (NaN) échoue aussi.
  const problems = days >= MIN_DAYS ? [] : [`expiration ${notAfter ?? 'absente'}`];
  return result(`expiry:${host}${suffix}`, problems, `expiration ${notAfter}`);
}

/** Verdicts de testssl.sh : nom de l'hôte couvert, chaîne reconnue par ses magasins d'autorités. */
function trustResult(report, host, suffix) {
  const problems = ['cert_trust', 'cert_chain_of_trust']
    .map((id) => [id, report.get(`${id}${suffix}`)])
    .filter(([, entry]) => entry?.severity !== 'OK')
    .map(([id, entry]) => `${id} : ${entry?.finding ?? 'absent'}`);
  return result(`trust:${host}${suffix}`, problems);
}

function chainResult(report, host, suffix, now) {
  const id = `cert:${host}${suffix}`;
  try {
    const chain = pemsOf(report, suffix).map((pem) => new X509Certificate(pem));
    return { id, ...checkChain(chain, now) };
  } catch (error) {
    return result(id, [`certificat illisible : ${error.message}`]);
  }
}

export function certResults(report, host, now) {
  const all = suffixes(report);
  // Sans certificat annoncé, le contrôle ne prouverait rien.
  if (all.length === 0) return [result(`cert:${host}`, ['aucun certificat'])];
  return all.flatMap((suffix) => [
    chainResult(report, host, suffix, now),
    expiryResult(report, host, suffix, now),
    trustResult(report, host, suffix),
  ]);
}
