// Un résultat par contrôle : `id` stable (celui des écarts connus), niveau et détail.
export const result = (id, problems, detail = 'conforme') => ({
  id,
  level: problems.length === 0 ? 'ok' : 'fail',
  detail: problems.length === 0 ? detail : problems.join(', '),
});
