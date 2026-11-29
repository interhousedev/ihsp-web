// LMS — H5P packages and interactive video answers.
// TODO(contract): hand-written until openapi/openapi.json of iht-backend is exported with these routes.

import { api } from "../client"
import { queryOptions, seg, type RequestOptions } from "../query"
import type {
  H5PLaunch,
  H5PPackage,
  InteractionResult,
  BlockResult,
  VideoPosition,
  XapiStatement,
} from "../types/lms-interactive"
import type {
  ActiveRuntime,
  LearningCodeDraft,
  LearningGrade,
  LearningGradeBody,
  LearningHiddenTests,
} from "../types/lms-widgets"

/** The upload limit of the backend (`H5P_MAX_PACKAGE_BYTES`). */
export const H5P_MAX_BYTES = 100 * 1024 * 1024

/** POST /v1/lms/courses/{id}/h5p — course `edit`; multipart field `file` (a `.h5p` zip). */
export function postLmsH5PPackage(courseId: string, file: File, opts?: RequestOptions): Promise<H5PPackage> {
  const form = new FormData()
  form.append("file", file)
  return api.request<H5PPackage>({
    ...opts,
    method: "POST",
    path: `/v1/lms/courses/${seg(courseId)}/h5p`,
    formData: form,
  })
}

/** GET /v1/lms/courses/{id}/steps/{step_id}/blocks/{block_id}/h5p — enrolled or staff; signed base path. */
export function getLmsH5PLaunch(
  courseId: string,
  stepId: string,
  blockId: string,
  opts?: RequestOptions,
): Promise<H5PLaunch> {
  return api.get<H5PLaunch>(`/v1/lms/courses/${seg(courseId)}/steps/${seg(stepId)}/blocks/${seg(blockId)}/h5p`, opts)
}

/** GET /v1/lms/courses/{id}/preview/steps/{step_id}/blocks/{block_id}/h5p — `view_drafts`; a draft's package. */
export function getLmsPreviewH5PLaunch(
  courseId: string,
  stepId: string,
  blockId: string,
  opts?: RequestOptions,
): Promise<H5PLaunch> {
  return api.get<H5PLaunch>(
    `/v1/lms/courses/${seg(courseId)}/preview/steps/${seg(stepId)}/blocks/${seg(blockId)}/h5p`,
    opts,
  )
}

export const getLmsH5PLaunchQuery = (courseId: string, stepId: string, blockId: string, preview: boolean) =>
  queryOptions({
    queryKey: ["lms", "course", courseId, preview ? "preview" : "steps", stepId, "h5p", blockId] as const,
    queryFn: ({ signal }) =>
      (preview ? getLmsPreviewH5PLaunch : getLmsH5PLaunch)(courseId, stepId, blockId, { signal }),
  })

/** POST /v1/lms/steps/{step_id}/blocks/{block_id}/h5p-result — enrolled; an xAPI statement of the player. */
export function postLmsH5PResult(
  stepId: string,
  blockId: string,
  statement: XapiStatement,
  opts?: RequestOptions,
): Promise<BlockResult> {
  return api.post<BlockResult>(`/v1/lms/steps/${seg(stepId)}/blocks/${seg(blockId)}/h5p-result`, { statement }, opts)
}

/** POST /v1/lms/courses/{course_id}/steps/{step_id}/blocks/{block_id}/result — enrolled; a graded code or HTML
 * block reports its score from the browser (self-reported; the best score and a pass are kept). */
export function postLmsWidgetResult(
  courseId: string,
  stepId: string,
  blockId: string,
  body: { score_pct: number; passed: boolean },
  opts?: RequestOptions,
): Promise<BlockResult> {
  return api.post<BlockResult>(
    `/v1/lms/courses/${seg(courseId)}/steps/${seg(stepId)}/blocks/${seg(blockId)}/result`,
    body,
    opts,
  )
}

/** POST /v1/lms/courses/{course_id}/steps/{step_id}/blocks/{block_id}/hidden-tests — enrolled, rate limited; the
 * hidden tests of a graded code block, run in the sandbox on submit. */
export function postLmsHiddenTests(
  courseId: string,
  stepId: string,
  blockId: string,
  opts?: RequestOptions,
): Promise<LearningHiddenTests> {
  return api.post<LearningHiddenTests>(
    `/v1/lms/courses/${seg(courseId)}/steps/${seg(stepId)}/blocks/${seg(blockId)}/hidden-tests`,
    undefined,
    opts,
  )
}

/** POST /v1/lms/steps/{step_id}/blocks/{block_id}/interactions/{id}/answer — enrolled; only the first answer counts. */
export function postLmsInteractionAnswer(
  stepId: string,
  blockId: string,
  interactionId: string,
  optionIds: string[],
  opts?: RequestOptions,
): Promise<InteractionResult> {
  return api.post<InteractionResult>(
    `/v1/lms/steps/${seg(stepId)}/blocks/${seg(blockId)}/interactions/${seg(interactionId)}/answer`,
    { option_ids: optionIds },
    opts,
  )
}

/** GET /v1/lms/learning/steps/{step_id}/blocks/{block_id}/position — where I stopped in an interactive video. */
export function getLmsVideoPosition(stepId: string, blockId: string, opts?: RequestOptions): Promise<VideoPosition> {
  return api.get<VideoPosition>(`/v1/lms/learning/steps/${seg(stepId)}/blocks/${seg(blockId)}/position`, {
    cache: "no-cache",
    ...opts,
  })
}

/** PUT /v1/lms/learning/steps/{step_id}/blocks/{block_id}/position — remembers the current time of the video. */
export function putLmsVideoPosition(
  stepId: string,
  blockId: string,
  positionSec: number,
  opts?: RequestOptions,
): Promise<VideoPosition> {
  return api.put<VideoPosition>(
    `/v1/lms/learning/steps/${seg(stepId)}/blocks/${seg(blockId)}/position`,
    { position_sec: positionSec },
    opts,
  )
}

/** GET /v1/lms/learning/steps/{step_id}/blocks/{block_id}/draft — my saved draft of a code block. */
export function getLmsCodeDraft(stepId: string, blockId: string, opts?: RequestOptions): Promise<LearningCodeDraft> {
  return api.get<LearningCodeDraft>(`/v1/lms/learning/steps/${seg(stepId)}/blocks/${seg(blockId)}/draft`, {
    cache: "no-cache",
    ...opts,
  })
}

/** PUT /v1/lms/learning/steps/{step_id}/blocks/{block_id}/draft — replaces my draft of a code block. */
export function putLmsCodeDraft(
  stepId: string,
  blockId: string,
  draft: LearningCodeDraft,
  opts?: RequestOptions,
): Promise<LearningCodeDraft> {
  return api.put<LearningCodeDraft>(`/v1/lms/learning/steps/${seg(stepId)}/blocks/${seg(blockId)}/draft`, draft, opts)
}

/**
 * POST /v1/lms/learning/steps/{step_id}/blocks/{block_id}/grade — the server grades my submission and keeps the score.
 * Errors: 413 (too large), 422 (invalid), 429 (too many submissions).
 */
export function postLmsCodeGrade(
  stepId: string,
  blockId: string,
  body: LearningGradeBody,
  opts?: RequestOptions,
): Promise<LearningGrade> {
  return api.post<LearningGrade>(`/v1/lms/learning/steps/${seg(stepId)}/blocks/${seg(blockId)}/grade`, body, opts)
}

/** GET /v1/lms/runtimes — the active version of every installed code runtime. */
export function getLmsRuntimes(opts?: RequestOptions): Promise<ActiveRuntime[]> {
  return api.get<ActiveRuntime[]>("/v1/lms/runtimes", opts)
}

export const lmsRuntimesQuery = () =>
  queryOptions({
    queryKey: ["lms", "runtimes"] as const,
    queryFn: ({ signal }) => getLmsRuntimes({ signal }),
    staleTime: 5 * 60_000,
  })
