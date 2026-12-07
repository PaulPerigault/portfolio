import type { Certification } from '@/domain/certification';

/**
 * `Milestones3D` ne sait poser qu'un lien « vérifier » à côté du nom. Le nom lui-même devient le
 * lien, sur le HTML rendu au build : dans la liste (`data-pp-name`) et dans le titre du panneau.
 */
const escapeAttribute = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** Balise ouvrante du nom (groupe 1) puis le nom (groupe 2), dans la ligne ou le panneau `id`. */
const nameInside = (id: string): RegExp =>
  new RegExp(
    `(<(?:li|article)\\b[^>]*\\bdata-pp-(?:item|detail)="${id}"[\\s\\S]*?` +
      `<(?:strong|p)\\b[^>]*(?:data-pp-name|pp-milestones__detail-title)[^>]*>)` +
      `\\s*([^<]*?)\\s*(?=</(?:strong|p)>)`,
    'g',
  );

const anchor = (name: string, url: string, hint: string): string =>
  `<a href="${escapeAttribute(url)}" target="_blank" rel="noopener noreferrer" ` +
  `aria-label="${name} (${escapeAttribute(hint)})">${name}</a>`;

export const linkCertificationNames = (
  html: string,
  certifications: readonly Certification[],
  newTabHint: string,
): string =>
  certifications.reduce((output, { id, verifyUrl }) => {
    if (!verifyUrl) return output;
    return output.replace(
      nameInside(id),
      (_match, open: string, name: string) => `${open}${anchor(name, verifyUrl, newTabHint)}`,
    );
  }, html);
