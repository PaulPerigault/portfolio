// Applique les écarts connus aux résultats, et signale ceux qui sont refermés.
export function judge(results, gaps, now) {
  const judged = results.map((entry) => {
    const gap = gaps.find(({ id }) => id === entry.id);
    if (!gap || entry.level !== 'fail' || now >= gap.until) return entry;
    const limit = gap.until.toISOString().slice(0, 10);
    const detail = `${entry.detail} (écart connu avant le ${limit} : ${gap.reason})`;
    return { ...entry, level: 'warn', detail };
  });
  const closed = gaps
    .filter(({ id }) => results.some((entry) => entry.id === id && entry.level === 'ok'))
    .map(({ id }) => `Écart refermé : retirer « ${id} » de scripts/lib/transport-gaps.mjs.`);
  return { results: judged, closed };
}
