// Whole-block translation variants (`/v1/lms/courses/{course_id}/steps/{step_id}/block-variants`): a full translated
// copy of a block in one language; the server keeps the answer and grading data of the source.

import type { components } from "../generated/openapi"
import { api } from "../client"
import { queryOptions, seg, type RequestOptions } from "../query"

type S = components["schemas"]

export type BlockVariantsView = S["BlockVariantsView"]
export type BlockVariantView = S["BlockVariantView"]
export type BlockVariantBody = S["BlockVariantBody"]
export type BlockVariantStatus = BlockVariantView["status"]

const base = (courseId: string, stepId: string) =>
  `/v1/lms/courses/${seg(courseId)}/steps/${seg(stepId)}/block-variants`
const one = (courseId: string, stepId: string, blockId: string, lang: string) =>
  `${base(courseId, stepId)}/${seg(blockId)}/${seg(lang)}`

export const lmsBlockVariantsKey = (courseId: string, stepId: string, lang: string) =>
  ["lms", "course", courseId, "block-variants", stepId, lang] as const

/** GET .../block-variants?lang= — course staff; every block of the step draft with its variant and state. */
export function getLmsBlockVariants(
  courseId: string,
  stepId: string,
  lang: string,
  opts?: RequestOptions,
): Promise<BlockVariantsView> {
  return api.get<BlockVariantsView>(base(courseId, stepId), { ...opts, query: { lang } })
}
export const getLmsBlockVariantsQuery = (courseId: string, stepId: string, lang: string) =>
  queryOptions({
    queryKey: lmsBlockVariantsKey(courseId, stepId, lang),
    queryFn: ({ signal }) => getLmsBlockVariants(courseId, stepId, lang, { signal }),
    staleTime: 0,
  })

/** PUT .../block-variants/{block_id}/{lang} — stores the variant (human, reviewed); 422 `lms/block-variant-invalid`. */
export function putLmsBlockVariant(
  courseId: string,
  stepId: string,
  blockId: string,
  lang: string,
  body: BlockVariantBody,
  opts?: RequestOptions,
): Promise<BlockVariantView> {
  return api.put<BlockVariantView>(one(courseId, stepId, blockId, lang), body, opts)
}

/** DELETE .../block-variants/{block_id}/{lang} — 204; the block falls back to field translations. */
export function deleteLmsBlockVariant(
  courseId: string,
  stepId: string,
  blockId: string,
  lang: string,
  opts?: RequestOptions,
): Promise<void> {
  return api.delete<void>(one(courseId, stepId, blockId, lang), opts)
}

/** POST .../block-variants/{block_id}/{lang}/review — marks the variant reviewed; 404 `lms/block-variant-not-found`. */
export function postLmsBlockVariantReview(
  courseId: string,
  stepId: string,
  blockId: string,
  lang: string,
  opts?: RequestOptions,
): Promise<BlockVariantView> {
  return api.post<BlockVariantView>(`${one(courseId, stepId, blockId, lang)}/review`, undefined, opts)
}
