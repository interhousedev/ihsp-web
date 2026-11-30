// LMS — exam templates: a Jinja page per exam kind and device that renders one question in a sandboxed iframe,
// with a schema of parameters authors set per block. Admin: `/v1/lms/admin/exam-templates*`; authors read the
// schema at `/v1/lms/exam-templates/{kind}/params-schema`. Errors: `lms/exam-template-not-found`,
// `lms/exam-template-invalid` (params.line), `lms/exam-params-invalid`.

import { api } from "../client"
import { queryOptions, seg, type RequestOptions } from "../query"
import type { ExamKind } from "../types/lms-widgets"

export type ExamTemplateVariant = "desktop" | "mobile"
export type ExamTemplateParamType = "bool" | "string" | "number" | "enum"
export type ExamTemplateParamValue = boolean | string | number
export type ExamTemplateLabel = { en: string; ru: string; uz: string }

export type ExamTemplateParam = {
  name: string
  type: ExamTemplateParamType
  default: ExamTemplateParamValue
  /** Only for `enum`. */
  options?: string[] | null
  label: ExamTemplateLabel
}

export type ExamTemplateBody = { source: string; params_schema: ExamTemplateParam[] }
export type ExamTemplate = ExamTemplateBody & {
  kind: ExamKind
  variant: ExamTemplateVariant
  /** True for the built-in template (nothing stored). */
  builtin: boolean
  updated_at: string | null
}

export type ExamTemplateQuestionType = "single" | "multiple" | "number" | "text" | "free"
export type ExamTemplatePreviewBody = ExamTemplateBody & {
  params: Record<string, ExamTemplateParamValue>
  question_type: ExamTemplateQuestionType
  with_passage: boolean
  lang: "uz" | "ru" | "en"
}
/** `html` goes into an iframe `srcdoc` with `sandbox="allow-scripts"`. */
export type ExamTemplatePreview = { html: string }

const one = (kind: ExamKind, variant: ExamTemplateVariant) =>
  `/v1/lms/admin/exam-templates/${seg(kind)}/${seg(variant)}`

export const lmsExamTemplateKey = (kind: ExamKind, variant: ExamTemplateVariant) =>
  ["lms", "admin", "exam-templates", kind, variant] as const

/** GET /v1/lms/admin/exam-templates — every stored template. */
export function getLmsExamTemplates(opts?: RequestOptions): Promise<ExamTemplate[]> {
  return api.get<ExamTemplate[]>("/v1/lms/admin/exam-templates", opts)
}
export const getLmsExamTemplatesQuery = () =>
  queryOptions({
    queryKey: ["lms", "admin", "exam-templates"] as const,
    queryFn: ({ signal }) => getLmsExamTemplates({ signal }),
  })

/** GET /v1/lms/exam-templates/{kind}/params-schema — course authors; the parameters of the kind's template. */
export function getLmsExamParamsSchema(kind: ExamKind, opts?: RequestOptions): Promise<ExamTemplateParam[]> {
  return api.get<ExamTemplateParam[]>(`/v1/lms/exam-templates/${seg(kind)}/params-schema`, opts)
}
export const getLmsExamParamsSchemaQuery = (kind: ExamKind) =>
  queryOptions({
    queryKey: ["lms", "exam-templates", kind, "params-schema"] as const,
    queryFn: ({ signal }) => getLmsExamParamsSchema(kind, { signal }),
  })

/** GET .../exam-templates/{kind}/{variant} — the stored template, or the built-in default. */
export function getLmsExamTemplate(
  kind: ExamKind,
  variant: ExamTemplateVariant,
  opts?: RequestOptions,
): Promise<ExamTemplate> {
  return api.get<ExamTemplate>(one(kind, variant), opts)
}
export const getLmsExamTemplateQuery = (kind: ExamKind, variant: ExamTemplateVariant) =>
  queryOptions({
    queryKey: lmsExamTemplateKey(kind, variant),
    queryFn: ({ signal }) => getLmsExamTemplate(kind, variant, { signal }),
  })

/** PUT .../exam-templates/{kind}/{variant} — stores the template; 422 when the Jinja source does not compile. */
export function putLmsExamTemplate(
  kind: ExamKind,
  variant: ExamTemplateVariant,
  body: ExamTemplateBody,
  opts?: RequestOptions,
): Promise<ExamTemplate> {
  return api.put<ExamTemplate>(one(kind, variant), body, opts)
}

/** DELETE .../exam-templates/{kind}/{variant} — 204; the kind falls back to the built-in template. */
export function deleteLmsExamTemplate(
  kind: ExamKind,
  variant: ExamTemplateVariant,
  opts?: RequestOptions,
): Promise<void> {
  return api.delete<void>(one(kind, variant), opts)
}

/** POST .../exam-templates/{kind}/{variant}/preview — renders an unsaved template with sample questions. */
export function postLmsExamTemplatePreview(
  kind: ExamKind,
  variant: ExamTemplateVariant,
  body: ExamTemplatePreviewBody,
  opts?: RequestOptions,
): Promise<ExamTemplatePreview> {
  return api.post<ExamTemplatePreview>(`${one(kind, variant)}/preview`, body, opts)
}
