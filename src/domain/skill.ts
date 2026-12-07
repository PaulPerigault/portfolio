import { Schema } from 'effect';

export const SkillCategory = Schema.Struct({
  category: Schema.NonEmptyString,
  /** `notions` : connaissances de base, affichées mais absentes du `knowsAbout` du JSON-LD. */
  level: Schema.optional(Schema.Literal('notions')),
  items: Schema.NonEmptyArray(Schema.NonEmptyString),
});
export type SkillCategory = typeof SkillCategory.Type;
