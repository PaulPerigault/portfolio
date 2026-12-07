/** Remplace les `{clé}` d'un texte par leur valeur ; une clé inconnue est laissée telle quelle. */
export const fillPlaceholders = (text: string, values: Readonly<Record<string, string>>): string =>
  text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);

export interface Segment {
  readonly text: string;
  readonly href?: string;
}

/** Découpe un texte autour de ses `{clé}` connues, chacune devenant un lien ; le reste est du texte. */
export const linkPlaceholders = (
  text: string,
  links: Readonly<Record<string, Segment>>,
): Segment[] =>
  text
    .split(/(\{\w+\})/)
    .filter(Boolean)
    .map((part) => links[part.slice(1, -1)] ?? { text: part });
