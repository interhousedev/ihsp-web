// Course translations (`/v1/lms/courses/{course_id}/translations`): per-field source and translation, review, AI draft.

import type { components } from "../generated/openapi"
import { api } from "../client"
import { queryOptions, seg, type RequestOptions } from "../query"

type S = components["schemas"]

export type TranslationLang = S["SaveTranslationsBody"]["lang"]
export type TranslationsView = S["TranslationsView"]
export type TranslationFieldView = S["TranslationFieldView"]
export type TranslationItem = S["TranslationItem"]
export type TranslationKey = S["TranslationKey"]
export type TranslationStatus = TranslationFieldView["status"]

const base = (courseId: string) => `/v1/lms/courses/${seg(courseId)}/translations`

export const lmsTranslationsKey = (courseId: string, lang: string, stepId?: string | null) =>
  ["lms", "course", courseId, "translations", lang, stepId ?? ""] as const

/** GET .../translations?lang=&step_id= — course staff; every source field with its translation and state. */
export function getLmsTranslations(
  courseId: string,
  params: { lang: TranslationLang; step_id?: string | null },
  opts?: RequestOptions,
): Promise<TranslationsView> {
  return api.get<TranslationsView>(base(courseId), { ...opts, query: { lang: params.lang, step_id: params.step_id } })
}
export const getLmsTranslationsQuery = (courseId: string, lang: TranslationLang, stepId?: string | null) =>
  queryOptions({
    queryKey: lmsTranslationsKey(courseId, lang, stepId),
    queryFn: ({ signal }) => getLmsTranslations(courseId, { lang, step_id: stepId }, { signal }),
    staleTime: 0,
  })

/** PUT .../translations — a human edit; stored as reviewed. Returns the touched fields. */
export function putLmsTranslations(
  courseId: string,
  body: { lang: TranslationLang; items: TranslationItem[] },
  opts?: RequestOptions,
): Promise<TranslationsView> {
  return api.put<TranslationsView>(base(courseId), body, opts)
}

/** POST .../translations/review — marks drafts reviewed. Returns the touched fields. */
export function postLmsTranslationsReview(
  courseId: string,
  body: { lang: TranslationLang; items: TranslationKey[] },
  opts?: RequestOptions,
): Promise<TranslationsView> {
  return api.post<TranslationsView>(`${base(courseId)}/review`, body, opts)
}

/** POST .../translations/ai-draft — 202; drafts the missing and stale fields of the course or one step. */
export function postLmsTranslationsAiDraft(
  courseId: string,
  body: { lang: TranslationLang; step_id?: string | null },
  opts?: RequestOptions,
): Promise<S["TranslationJobView"]> {
  return api.post<S["TranslationJobView"]>(`${base(courseId)}/ai-draft`, body, opts)
}
