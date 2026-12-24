// Appels à l'API GitHub communs aux veilles : lecture JSON, et une seule issue ouverte par titre.
export const API = 'https://api.github.com';

const headers = (token) => ({
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
});

export const getJson = async (fetchFn, url, token) => {
  const response = await fetchFn(url, { headers: headers(token) });
  if (!response.ok) throw new Error(`GitHub : HTTP ${response.status} sur ${url}`);
  return response.json();
};

/** @returns {Promise<string | null>} adresse de l'issue créée, ou null si le titre est déjà ouvert */
export async function openIssueOnce({ fetch: fetchFn, token, repo }, { title, body }) {
  const open = await getJson(fetchFn, `${API}/repos/${repo}/issues?state=open&per_page=100`, token);
  if (open.some((issue) => issue.title === title)) return null;
  const created = await fetchFn(`${API}/repos/${repo}/issues`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ title, body }),
  });
  if (!created.ok) throw new Error(`Création de l'issue : HTTP ${created.status}`);
  return (await created.json()).html_url;
}
