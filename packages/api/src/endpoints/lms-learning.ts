// LMS — catalog, enrollment, step player, attempts, card study, review.

import { api } from "../client"
import { keys } from "../keys"
import { queryOptions, seg, type RequestOptions } from "../query"
import type {
  AttemptAnswersBody,
  AttemptOverrideBody,
  AttemptResult,
  AttemptReview,
  AttemptStartParams,
  AttemptView,
  CourseCard,
  CourseCatalogParams,
  CourseJoinBody,
  CoursePage,
  GuestCheckBody,
  GuestCoursePage,
  CourseStudent,
  LmsCardReviewBody,
  LmsCardStudy,
  MediaGrants,
  MediaRedeem,
  MediaRedeemBody,
  MyCourses,
  StepProgressItem,
  StepView,
  VideoCaptions,
  VideoStream,
} from "../types/lms-learning"
import type { LearningGrade, LearningGradeBody } from "../types/lms-widgets"

/** The content language of a learner read (`?lang=`); without it the server answers in the course's source language. */
type LangParam = { lang?: string }
const langQuery = (lang: string | undefined) => (lang ? { lang } : undefined)

/** GET /v1/lms/courses?query — bearer; published public courses. */
export function getLmsCourses(params?: CourseCatalogParams, opts?: RequestOptions): Promise<CourseCard[]> {
  return api.get<CourseCard[]>("/v1/lms/courses", { ...opts, query: params })
}
export const getLmsCoursesQuery = (params?: CourseCatalogParams) =>
  queryOptions({
    queryKey: keys.lms.courses(params?.query),
    queryFn: ({ signal }) => getLmsCourses(params, { signal }),
  })

/** GET /v1/lms/my-courses — bearer; enrolled and managed courses. */
export function getLmsMyCourses(opts?: RequestOptions): Promise<MyCourses> {
  return api.get<MyCourses>("/v1/lms/my-courses", opts)
}
export const getLmsMyCoursesQuery = () =>
  queryOptions({
    queryKey: keys.lms.myCourses(),
    queryFn: ({ signal }) => getLmsMyCourses({ signal }),
  })

/** Courses the user manages (`my-courses.managed`), for the connector course picker. */
export async function listMyManagedCourses(opts?: RequestOptions): Promise<CourseCard[]> {
  return (await getLmsMyCourses(opts)).managed
}

/** GET /v1/lms/courses/{slug} — bearer. */
export function getLmsCourse(slug: string, opts?: RequestOptions & LangParam): Promise<CoursePage> {
  const { lang, ...rest } = opts ?? {}
  return api.get<CoursePage>(`/v1/lms/courses/${seg(slug)}`, { ...rest, query: langQuery(lang) })
}
export const getLmsCourseQuery = (slug: string, lang?: string) =>
  queryOptions({
    queryKey: lang ? [...keys.lms.course(slug), lang] : keys.lms.course(slug),
    queryFn: ({ signal }) => getLmsCourse(slug, { signal, lang }),
  })

/** POST /v1/lms/courses/{id}/enroll — bearer; public courses only. */
export function postLmsCourseEnroll(id: string, opts?: RequestOptions): Promise<CoursePage> {
  return api.post<CoursePage>(`/v1/lms/courses/${seg(id)}/enroll`, undefined, opts)
}

/** POST /v1/lms/join — bearer, rate limited; joins by invite code. */
export function postLmsJoin(body: CourseJoinBody, opts?: RequestOptions): Promise<CoursePage> {
  return api.post<CoursePage>("/v1/lms/join", body, opts)
}

/** POST /v1/lms/media/redeem — bearer optional, rate limited; opens a media link. Any refusal is the same 404. */
export function postLmsMediaRedeem(body: MediaRedeemBody, opts?: RequestOptions): Promise<MediaRedeem> {
  return api.post<MediaRedeem>("/v1/lms/media/redeem", body, opts)
}

/** GET /v1/lms/media/grants — bearer; the media links issued for me. */
export function getLmsMediaGrants(opts?: RequestOptions): Promise<MediaGrants> {
  return api.get<MediaGrants>("/v1/lms/media/grants", opts)
}

/** DELETE /v1/lms/media/grants/{id} — bearer; stops one of my media links. */
export function deleteLmsMediaGrant(grantId: string, opts?: RequestOptions): Promise<void> {
  return api.delete<void>(`/v1/lms/media/grants/${seg(grantId)}`, opts)
}

/** GET /v1/lms/courses/{id}/steps/{step_id} — enrolled or staff. */
export function getLmsCourseStep(
  courseId: string,
  stepId: string,
  opts?: RequestOptions & LangParam,
): Promise<StepView> {
  const { lang, ...rest } = opts ?? {}
  return api.get<StepView>(`/v1/lms/courses/${seg(courseId)}/steps/${seg(stepId)}`, {
    ...rest,
    query: langQuery(lang),
  })
}
export const getLmsCourseStepQuery = (courseId: string, stepId: string, lang?: string) =>
  queryOptions({
    queryKey: lang ? [...keys.lms.step(courseId, stepId), lang] : keys.lms.step(courseId, stepId),
    queryFn: ({ signal }) => getLmsCourseStep(courseId, stepId, { signal, lang }),
  })

/** GET /v1/lms/courses/{id}/steps/{step_id}/blocks/{block_id}/video — enrolled or course staff; short-lived stream URL. */
export function getLmsStepVideo(
  courseId: string,
  stepId: string,
  blockId: string,
  opts?: RequestOptions,
): Promise<VideoStream> {
  return api.get<VideoStream>(
    `/v1/lms/courses/${seg(courseId)}/steps/${seg(stepId)}/blocks/${seg(blockId)}/video`,
    opts,
  )
}
export const getLmsStepVideoQuery = (courseId: string, stepId: string, blockId: string) =>
  queryOptions({
    queryKey: keys.lms.video(courseId, stepId, blockId),
    queryFn: ({ signal }) => getLmsStepVideo(courseId, stepId, blockId, { signal }),
  })

/** GET /v1/lms/courses/{id}/preview/steps/{step_id}/blocks/{block_id}/video — course:view_drafts; stream URL of a draft. */
export function getLmsPreviewStepVideo(
  courseId: string,
  stepId: string,
  blockId: string,
  opts?: RequestOptions,
): Promise<VideoStream> {
  return api.get<VideoStream>(
    `/v1/lms/courses/${seg(courseId)}/preview/steps/${seg(stepId)}/blocks/${seg(blockId)}/video`,
    opts,
  )
}
export const getLmsPreviewStepVideoQuery = (courseId: string, stepId: string, blockId: string) =>
  queryOptions({
    queryKey: keys.lms.previewVideo(courseId, stepId, blockId),
    queryFn: ({ signal }) => getLmsPreviewStepVideo(courseId, stepId, blockId, { signal }),
  })

/** GET /v1/lms/courses/{id}/steps/{step_id}/blocks/{block_id}/captions — enrolled or course staff; caption track URLs. */
export function getLmsStepCaptions(
  courseId: string,
  stepId: string,
  blockId: string,
  opts?: RequestOptions,
): Promise<VideoCaptions> {
  return api.get<VideoCaptions>(
    `/v1/lms/courses/${seg(courseId)}/steps/${seg(stepId)}/blocks/${seg(blockId)}/captions`,
    opts,
  )
}
export const getLmsStepCaptionsQuery = (courseId: string, stepId: string, blockId: string) =>
  queryOptions({
    queryKey: keys.lms.captions(courseId, stepId, blockId),
    queryFn: ({ signal }) => getLmsStepCaptions(courseId, stepId, blockId, { signal }),
  })

/** GET /v1/lms/courses/{id}/preview/steps/{step_id}/blocks/{block_id}/captions — course:view_drafts; draft tracks. */
export function getLmsPreviewStepCaptions(
  courseId: string,
  stepId: string,
  blockId: string,
  opts?: RequestOptions,
): Promise<VideoCaptions> {
  return api.get<VideoCaptions>(
    `/v1/lms/courses/${seg(courseId)}/preview/steps/${seg(stepId)}/blocks/${seg(blockId)}/captions`,
    opts,
  )
}
export const getLmsPreviewStepCaptionsQuery = (courseId: string, stepId: string, blockId: string) =>
  queryOptions({
    queryKey: keys.lms.previewCaptions(courseId, stepId, blockId),
    queryFn: ({ signal }) => getLmsPreviewStepCaptions(courseId, stepId, blockId, { signal }),
  })

/** POST /v1/lms/steps/{step_id}/viewed — enrolled; with `blockId` that text or video block is passed (seen). */
export function postLmsStepViewed(stepId: string, blockId?: string, opts?: RequestOptions): Promise<StepProgressItem> {
  return api.post<StepProgressItem>(`/v1/lms/steps/${seg(stepId)}/viewed`, undefined, {
    ...opts,
    query: blockId === undefined ? undefined : { block_id: blockId },
  })
}

/** POST /v1/lms/steps/{step_id}/blocks/{block_id}/attempts — enrolled; staff with `view_drafts` use `preview: true`. */
export function postLmsStepBlockAttempts(
  stepId: string,
  blockId: string,
  params?: AttemptStartParams,
  opts?: RequestOptions,
): Promise<AttemptView> {
  return api.post<AttemptView>(`/v1/lms/steps/${seg(stepId)}/blocks/${seg(blockId)}/attempts`, undefined, {
    ...opts,
    query: params,
  })
}

/** PUT /v1/lms/attempts/{id}/answers — attempt owner; saves answers. */
export function putLmsAttemptAnswers(
  id: string,
  body: AttemptAnswersBody,
  opts?: RequestOptions,
): Promise<AttemptView> {
  return api.put<AttemptView>(`/v1/lms/attempts/${seg(id)}/answers`, body, opts)
}

/** POST /v1/lms/attempts/{id}/submit — attempt owner. */
export function postLmsAttemptSubmit(id: string, opts?: RequestOptions): Promise<AttemptResult> {
  return api.post<AttemptResult>(`/v1/lms/attempts/${seg(id)}/submit`, undefined, opts)
}

/** POST /v1/lms/steps/{step_id}/cards/{card_id}/review — enrolled. */
export function postLmsStepCardReview(
  stepId: string,
  cardId: string,
  body: LmsCardReviewBody,
  opts?: RequestOptions,
): Promise<LmsCardStudy> {
  return api.post<LmsCardStudy>(`/v1/lms/steps/${seg(stepId)}/cards/${seg(cardId)}/review`, body, opts)
}

/** GET /v1/lms/steps/{step_id}/cards/next?block_id= — enrolled. */
export function getLmsStepCardsNext(stepId: string, blockId: string, opts?: RequestOptions): Promise<LmsCardStudy> {
  return api.get<LmsCardStudy>(`/v1/lms/steps/${seg(stepId)}/cards/next`, {
    ...opts,
    query: { block_id: blockId },
  })
}
export const getLmsStepCardsNextQuery = (stepId: string, blockId: string) =>
  queryOptions({
    queryKey: keys.lms.cardNext(stepId, blockId),
    queryFn: ({ signal }) => getLmsStepCardsNext(stepId, blockId, { signal }),
  })

/** GET /v1/lms/courses/{id}/students — course:review. */
export function getLmsCourseStudents(courseId: string, opts?: RequestOptions): Promise<CourseStudent[]> {
  return api.get<CourseStudent[]>(`/v1/lms/courses/${seg(courseId)}/students`, opts)
}
export const getLmsCourseStudentsQuery = (courseId: string) =>
  queryOptions({
    queryKey: keys.lms.students(courseId),
    queryFn: ({ signal }) => getLmsCourseStudents(courseId, { signal }),
  })

/** GET /v1/lms/attempts/{id} — course:review or owner. */
export function getLmsAttempt(id: string, opts?: RequestOptions): Promise<AttemptReview> {
  return api.get<AttemptReview>(`/v1/lms/attempts/${seg(id)}`, opts)
}
export const getLmsAttemptQuery = (id: string) =>
  queryOptions({
    queryKey: keys.lms.attempt(id),
    queryFn: ({ signal }) => getLmsAttempt(id, { signal }),
  })

/** POST /v1/lms/attempts/{id}/override — course:review. */
export function postLmsAttemptOverride(
  id: string,
  body: AttemptOverrideBody,
  opts?: RequestOptions,
): Promise<AttemptReview> {
  return api.post<AttemptReview>(`/v1/lms/attempts/${seg(id)}/override`, body, opts)
}

// --- Names used by the app plans ---

export const listCourses = getLmsCourses
export const getMyCourses = getLmsMyCourses
export const getCoursePage = getLmsCourse
export const postEnroll = postLmsCourseEnroll
export const postJoin = postLmsJoin

// The guest side: published public courses read without signing in. No token is sent and a 401 never starts a login.

/** GET /v1/lms/public/courses?query — no token; published public courses. */
export function getPublicLmsCourses(params?: CourseCatalogParams, opts?: RequestOptions): Promise<CourseCard[]> {
  return api.get<CourseCard[]>("/v1/lms/public/courses", { ...opts, auth: "none", query: params })
}
export const getPublicLmsCoursesQuery = (params?: CourseCatalogParams) =>
  queryOptions({
    queryKey: ["lms", "public", "courses", params?.query ?? ""] as const,
    queryFn: ({ signal }) => getPublicLmsCourses(params, { signal }),
  })

/** GET /v1/lms/public/courses/{slug or id} — no token; the course page without progress. */
export function getPublicLmsCourse(ref: string, opts?: RequestOptions & LangParam): Promise<GuestCoursePage> {
  const { lang, ...rest } = opts ?? {}
  return api.get<GuestCoursePage>(`/v1/lms/public/courses/${seg(ref)}`, {
    ...rest,
    auth: "none",
    query: langQuery(lang),
  })
}
/** The guest page in the shape of the personal one: a staff member has a name and no account, so the id is the order. */
export const getPublicLmsCourseQuery = (ref: string, lang?: string) =>
  queryOptions({
    queryKey: lang ? (["lms", "public", "course", ref, lang] as const) : (["lms", "public", "course", ref] as const),
    queryFn: async ({ signal }): Promise<CoursePage> => {
      const page = await getPublicLmsCourse(ref, { signal, lang })
      return {
        ...page,
        staff: page.staff.map((item) => ({
          user: { id: `guest-${item.position}`, first_name: item.name, last_name: "" },
          role: "",
          permissions: [],
          show_on_page: true,
          position: item.position,
        })),
      }
    },
  })

/** GET /v1/lms/public/courses/{id}/steps/{step_id} — no token; a lesson without answers or personal state. */
export function getPublicLmsCourseStep(
  courseId: string,
  stepId: string,
  opts?: RequestOptions & LangParam,
): Promise<StepView> {
  const { lang, ...rest } = opts ?? {}
  return api.get<StepView>(`/v1/lms/public/courses/${seg(courseId)}/steps/${seg(stepId)}`, {
    ...rest,
    auth: "none",
    query: langQuery(lang),
  })
}
export const getPublicLmsCourseStepQuery = (courseId: string, stepId: string, lang?: string) =>
  queryOptions({
    queryKey: lang
      ? (["lms", "public", "course", courseId, "steps", stepId, lang] as const)
      : (["lms", "public", "course", courseId, "steps", stepId] as const),
    queryFn: ({ signal }) => getPublicLmsCourseStep(courseId, stepId, { signal, lang }),
  })

/** The base of a guest action on a step of a public course. */
const publicStep = (courseId: string, stepId: string) => `/v1/lms/public/courses/${seg(courseId)}/steps/${seg(stepId)}`

/** POST /v1/lms/public/courses/{id}/steps/{step_id}/tests/{block_id}/attempt — no token; a guest attempt (nothing is stored). 429: rate-limited. */
export function postPublicLmsTestAttempt(
  courseId: string,
  stepId: string,
  blockId: string,
  opts?: RequestOptions,
): Promise<AttemptView> {
  return api.post<AttemptView>(`${publicStep(courseId, stepId)}/tests/${seg(blockId)}/attempt`, undefined, {
    ...opts,
    auth: "none",
  })
}

/** POST /v1/lms/public/courses/{id}/steps/{step_id}/tests/{block_id}/check — no token; grades a guest attempt. 429: rate-limited. */
export function postPublicLmsTestCheck(
  courseId: string,
  stepId: string,
  blockId: string,
  body: GuestCheckBody,
  opts?: RequestOptions,
): Promise<AttemptResult> {
  return api.post<AttemptResult>(`${publicStep(courseId, stepId)}/tests/${seg(blockId)}/check`, body, {
    ...opts,
    auth: "none",
  })
}

/** POST /v1/lms/public/courses/{id}/steps/{step_id}/code/{block_id}/grade — no token; server grading of guest code. 429: rate-limited. */
export function postPublicLmsCodeGrade(
  courseId: string,
  stepId: string,
  blockId: string,
  body: LearningGradeBody,
  opts?: RequestOptions,
): Promise<LearningGrade> {
  return api.post<LearningGrade>(`${publicStep(courseId, stepId)}/code/${seg(blockId)}/grade`, body, {
    ...opts,
    auth: "none",
  })
}
