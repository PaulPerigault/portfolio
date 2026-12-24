// En-têtes de sécurité lus par testssl.sh sur les deux sites.
import { result } from './transport-result.mjs';

const HEADERS = [
  'HSTS_time',
  'X-Frame-Options',
  'X-Content-Type-Options',
  'Content-Security-Policy',
  'Permissions-Policy',
  'Referrer-Policy',
  'Cross-Origin-Opener-Policy',
  'Cross-Origin-Resource-Policy',
];
const EXTRA = { 'design.paulperigault.dev': ['Cross-Origin-Embedder-Policy'] };

export function headerResults(report, host) {
  const expected = [...HEADERS, ...(EXTRA[host] ?? [])];
  const problems = expected.filter((id) => !report.has(id)).map((id) => `${id} absent`);
  const hsts = report.get('HSTS_time');
  if (hsts && hsts.severity !== 'OK') problems.push(`HSTS trop court : ${hsts.finding}`);
  return [result(`headers:${host}`, problems, `${expected.length} en-têtes présents`)];
}
