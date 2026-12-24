// Jugement d'un rapport testssl.sh : versions TLS, échange de clés, certificats et en-têtes.
import { certResults } from './transport-certs.mjs';
import { headerResults } from './transport-headers.mjs';
import { result } from './transport-result.mjs';

/** Hôtes Pages : TLS 1.2 y est admis (#502) et les en-têtes de sécurité y sont exigés. */
const PAGES_HOSTS = ['paulperigault.fr', 'design.paulperigault.dev'];

const PROTOCOLS = ['SSLv2', 'SSLv3', 'TLS1', 'TLS1_1', 'TLS1_2', 'TLS1_3'];

function protocolResults(report, host) {
  const finding = (id) => report.get(id).finding;
  const offered = (id) => finding(id) !== 'not offered';
  const show = (id) => `${id} : ${finding(id)}`;
  const old = PAGES_HOSTS.includes(host) ? ['TLS1', 'TLS1_1'] : ['TLS1', 'TLS1_1', 'TLS1_2'];
  const broken = ['SSLv2', 'SSLv3'].filter(offered).map(show);
  if (!finding('TLS1_3').startsWith('offered')) broken.push(show('TLS1_3'));
  const kems = finding('FS_KEMs').split(' ').includes('X25519MLKEM768');
  return [
    result(`tls-versions:${host}`, old.filter(offered).map(show)),
    result(`tls-protocols:${host}`, broken),
    result(`tls-kem:${host}`, kems ? [] : [`X25519MLKEM768 absent : ${finding('FS_KEMs')}`]),
  ];
}

/** @param {Map<string, { finding: string, severity: string }>} report */
export function checkReport(report, host, now) {
  const missing = [...PROTOCOLS, 'FS_KEMs', 'cert_numbers'].filter((id) => !report.has(id));
  if (missing.length > 0) {
    return [result(`scan:${host}`, [`rapport incomplet, sans ${missing.join(', ')}`])];
  }
  return [
    ...protocolResults(report, host),
    ...certResults(report, host, now),
    ...(PAGES_HOSTS.includes(host) ? headerResults(report, host) : []),
  ];
}
