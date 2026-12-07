import { Schema } from 'effect';
import { YearMonth } from './year-month';

/** Réalisation détaillée à l'intérieur d'un poste. */
const Highlight = Schema.Struct({
  title: Schema.NonEmptyString,
  text: Schema.NonEmptyString,
});
export type Highlight = typeof Highlight.Type;

export const Experience = Schema.Struct({
  id: Schema.NonEmptyString,
  company: Schema.NonEmptyString,
  role: Schema.NonEmptyString,
  location: Schema.NonEmptyString,
  dateStart: YearMonth,
  dateEnd: Schema.NullOr(YearMonth),
  description: Schema.NonEmptyString,
  highlights: Schema.optionalWith(Schema.Array(Highlight), { default: () => [] }),
  tags: Schema.Array(Schema.NonEmptyString),
});
export type Experience = typeof Experience.Type;
