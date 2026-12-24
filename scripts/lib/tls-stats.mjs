// Part de TLS 1.2 par hôte et par client, et règle de décision écrite avant la mesure.
// Fonctions pures : elles reçoivent les lignes de `httpRequestsAdaptiveGroups`.

export const USEFUL_ROBOTS = [
  'Googlebot',
  'Bingbot',
  'DuckDuckBot',
  'Applebot',
  'GPTBot',
  'OAI-SearchBot',
  'ClaudeBot',
  'PerplexityBot',
  'LinkedInBot',
  'facebookexternalhit',
  'Slackbot',
  'Twitterbot',
];
const MIN_TLS_REQUESTS = 1000;
const MAX_TLS12_SHARE = 0.01;
const TOP_AGENTS = 15;
const LEGACY = ['TLSv1', 'TLSv1.1'];

const total = (rows) => rows.reduce((sum, row) => sum + row.count, 0);
const inProtocols = (rows, protocols) => rows.filter((row) => protocols.includes(row.protocol));
// Un user agent est écrit par le client : il peut être imité, on ne le croit pas sur parole.
const isRobot = (row, robot) => row.agent.toLowerCase().includes(robot.toLowerCase());

const topAgents = (tls) => {
  const counts = new Map();
  for (const { agent, count } of inProtocols(tls, ['TLSv1.2']))
    counts.set(agent, (counts.get(agent) ?? 0) + count);
  const modern = new Set(inProtocols(tls, ['TLSv1.3']).map((row) => row.agent));
  return [...counts]
    .sort(([, a], [, b]) => b - a)
    .slice(0, TOP_AGENTS)
    .map(([agent, count]) => ({ agent, count, alsoTls13: modern.has(agent) }));
};

const verdict = ({ requests, share12, robots12, cut }) => {
  if (robots12.length > 0) return `garder (robots utiles en TLS 1.2 : ${robots12.join(', ')})`;
  // Lignes manquantes : un robot utile a pu être coupé.
  if (cut) return 'données insuffisantes (total tronqué)';
  if (requests < MIN_TLS_REQUESTS) return 'données insuffisantes';
  if (share12 >= MAX_TLS12_SHARE) return 'garder';
  return 'Refuser TLS 1.2';
};

const summarizeHost = (rows) => {
  // « none » : HTTP en clair, jamais compté dans le total TLS.
  const tls = rows.filter((row) => row.protocol !== 'none');
  const tls12 = inProtocols(tls, ['TLSv1.2']);
  const requests = total(tls);
  const summary = {
    requests,
    cut: rows.some((row) => row.cut),
    plain: total(rows) - requests,
    share12: requests ? total(tls12) / requests : 0,
    shareLegacy: requests ? total(inProtocols(tls, LEGACY)) / requests : 0,
    robots12: USEFUL_ROBOTS.filter((robot) => tls12.some((row) => isRobot(row, robot))),
    unseen: USEFUL_ROBOTS.filter((robot) => !tls.some((row) => isRobot(row, robot))),
    agents: topAgents(tls),
  };
  return { ...summary, verdict: verdict(summary) };
};

/** @param {{ host: string, protocol: string, agent: string, count: number }[]} rows */
export const summarize = (rows) =>
  [...Map.groupBy(rows, (row) => row.host)]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([host, hostRows]) => ({ host, ...summarizeHost(hostRows) }));

const percent = (share) => `${(share * 100).toFixed(2)} %`;
// Texte choisi par le client : sans caractères de contrôle, pour ne pas piloter le terminal.
const printable = (text) => text.replace(/\p{C}/gu, '?');

const agentLine = ({ agent, count, alsoTls13 }) =>
  `    ${count}  ${alsoTls13 ? 'aussi en 1.3' : 'jamais en 1.3'}  ${printable(agent) || '(vide)'}`;

/** @param {ReturnType<typeof summarize>[number]} host */
export const hostReport = (host) => [
  '',
  `# ${printable(host.host)}`,
  `  requêtes en TLS : ${host.requests} (HTTP en clair, à part : ${host.plain})`,
  `  part de TLS 1.2 : ${percent(host.share12)}`,
  `  part de TLS 1.0 et 1.1 : ${percent(host.shareLegacy)}`,
  '  premiers user agents en TLS 1.2 :',
  ...(host.agents.length ? host.agents.map(agentLine) : ['    aucun']),
  `  robots utiles jamais vus en TLS (on ne sait rien d'eux) : ${host.unseen.join(', ') || 'aucun'}`,
  `  verdict : ${host.verdict}`,
];
