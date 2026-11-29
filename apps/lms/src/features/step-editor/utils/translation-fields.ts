import type { TranslationFieldView, TranslationsView } from "@ihsp/api"

export type FieldFilter = "all" | "missing" | "stale"

export const fieldKey = (field: Pick<TranslationFieldView, "entity_kind" | "entity_id" | "field_path">) =>
  `${field.entity_kind}:${field.entity_id}:${field.field_path}`

/** The fields shown under a filter: "missing" and "stale" narrow the list to the ones that need work. */
export function filterFields(fields: readonly TranslationFieldView[], filter: FieldFilter): TranslationFieldView[] {
  return filter === "all" ? [...fields] : fields.filter((field) => field.status === filter)
}

/** Fields that still need a translation or an update: the AI draft covers exactly these. */
export const pendingCount = (fields: readonly TranslationFieldView[]) =>
  fields.filter((field) => field.status !== "current").length

/** The cached view with the touched fields (from a PUT or a review) swapped in by key. */
export function mergeTouched(current: TranslationsView | undefined, touched: TranslationsView): TranslationsView {
  if (!current) return touched
  const next = new Map(touched.fields.map((field) => [fieldKey(field), field]))
  return { ...current, fields: current.fields.map((field) => next.get(fieldKey(field)) ?? field) }
}

/** A cheap fingerprint of the fields, to see whether a poll brought anything new. */
export const fieldsSignature = (fields: readonly TranslationFieldView[]) =>
  fields.map((field) => `${fieldKey(field)}|${field.status}|${field.review}|${field.text}`).join("\n")
