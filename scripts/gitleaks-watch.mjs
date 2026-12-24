// Ouvre une issue quand une version de gitleaks plus récente que celle épinglée sort.
// Lancé chaque semaine par .github/workflows/gitleaks-watch.yml (GITHUB_TOKEN, `issues: write`).
//   node scripts/gitleaks-watch.mjs     (GITHUB_TOKEN et GITHUB_REPOSITORY requis)
import { readFileSync } from 'node:fs';
import { API, getJson, openIssueOnce } from './lib/github-issue.mjs';
import {
  checksumFor,
  isNewer,
  issueBody,
  issueTitle,
  pinnedVersion,
  releaseVersion,
} from './lib/gitleaks-watch.mjs';

/** @returns {Promise<'up-to-date' | 'exists' | 'created'>} */
export async function watchGitleaks({ fetch: fetchFn, token, repo, workflow, log }) {
  const current = pinnedVersion(workflow);
  if (!current) throw new Error('GITLEAKS_VERSION introuvable dans code-scan.yml');
  const release = await getJson(fetchFn, `${API}/repos/gitleaks/gitleaks/releases/latest`, token);
  const version = releaseVersion(release.tag_name);
  if (!isNewer(version, current)) return (log(`gitleaks ${current} est à jour.`), 'up-to-date');
  const asset = release.assets.find((a) => a.name === `gitleaks_${version}_checksums.txt`);
  const sums = await (await fetchFn(asset?.browser_download_url ?? '')).text();
  const sha256 = checksumFor(sums, version);
  if (!sha256) throw new Error(`SHA-256 de gitleaks ${version} introuvable dans la release`);
  const title = issueTitle(version);
  const body = issueBody({ current, version, sha256, url: release.html_url });
  const url = await openIssueOnce({ fetch: fetchFn, token, repo }, { title, body });
  if (!url) return (log(`Issue déjà ouverte : ${title}`), 'exists');
  log(`Issue ouverte : ${url}`);
  return 'created';
}

if (import.meta.main) {
  await watchGitleaks({
    fetch: globalThis.fetch,
    token: process.env.GITHUB_TOKEN ?? '',
    repo: process.env.GITHUB_REPOSITORY ?? '',
    workflow: readFileSync('.github/workflows/code-scan.yml', 'utf8'),
    log: (line) => console.log(line),
  });
}
