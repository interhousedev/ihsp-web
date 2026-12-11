// LMS — catalog, learning, attempts, review (backend § API contract → "LMS (B12 authoring, B13 learning)" rows of B13, and Schemas).

import type { components } from "../generated/openapi"
import type { PersonRef, ReviewRating } from "./common"
import type { StudyNext } from "./flashcards"
import type { LearningH5PBlock, LearningInteractiveVideoBlock } from "./lms-interactive"
import type { LearningAiReviewBlock, LearningCodeBlock, LearningExamBlock, LearningHtmlBlock } from "./lms-widgets"

export type CourseCard = {
  id: string
  slug: string
  title: string
  description: string
  cover_url: string | null
  steps_count: number
  progress_pct: number | null
  visibility: "public" | "invite"
  updated_at: string | null
  // TODO(contract): published with the settings routes; optional until the OpenAPI types carry them.
  summary?: string | null
  accent_color?: string | null
  cover_file_id?: string | null
  /** Who may open the course; `locked` is true when this caller may not (the card stays visible with a lock). */
  access?: AccessAudience
  locked?: boolean
  /** The viewer has an enrolment. */
  enrolled?: boolean
  /** The viewer may self-enrol now. */
  can_enrol?: boolean
  /** First visible step, to open the materials after sign-up. */
  first_step_id?: string | null
}

export type AccessAudience = "public" | "signed_in" | "students" | "chosen"
export type WhenDenied = "hidden" | "locked"

/** Whom to ask for access to a locked item with a chosen audience. */
export type LearningContact = { name: string; telegram?: string | null }

export type CourseStaffItem = {
  user: PersonRef
  role: string
  permissions: ("edit" | "publish" | "review" | "manage_staff" | "view_drafts")[]
  show_on_page: boolean
  position: number
}

export type OutlineSection = {
  id: string
  title: string
  steps: {
    step_id: string
    title: string
    completed?: boolean
    badge?: "new" | "changed" | "removed" | "mcp" | "ai" | null
  }[]
}

/**
 * The outline a learner sees: steps are new or changed since the last visit (editors also see removed and MCP steps).
 * A step is a lesson of the learner screens; its points are what a perfect pass of its tests gives.
 */
type GeneratedOutlineStep = components["schemas"]["LearningOutlineStepView"]

export type LearnerOutlineSection = Omit<OutlineSection, "steps"> & {
  steps: (Pick<GeneratedOutlineStep, "kind" | "estimated_minutes" | "lock_reason"> &
    Omit<OutlineSection["steps"][number], "badge"> & {
      badge?: "new" | "changed" | null
      access?: AccessAudience
      /** The caller may not open this lesson; it shows with a lock. */
      locked?: boolean
      /** Points of the lesson's tests (0 for a lesson without tests). */
      points_total: number
      /** Points the student earned in the lesson; `null` when not enrolled. */
      points_earned: number | null
    })[]
}

export type CoursePage = CourseCard &
  Pick<components["schemas"]["LearningCoursePageView"], "continue_step_id" | "enrolled_via" | "languages"> & {
    /** The source language of the course. */
    language?: string
    staff: CourseStaffItem[]
    outline: LearnerOutlineSection[]
    enrolled: boolean
    can_edit: boolean
    changed_since_last_visit: string[]
    /** Lessons the student completed; `null` when not enrolled. */
    steps_completed: number | null
    /** Points of all tests of the live version ("Course progress: earned/total"). */
    points_total: number
    /** Points the student earned; `null` when not enrolled. */
    points_earned: number | null
    /** Whom to ask when the course or a lesson is locked for a chosen audience. */
    contact?: LearningContact | null
  }

/** The level of the caller: platform-wide or inside one course. */
export type MyLevel = components["schemas"]["MyLevelOut"]

/** The course page for guests: staff are name and position only. */
export type GuestCoursePage = Omit<CoursePage, "staff"> & {
  staff: { name: string; position: number }[]
}

/** A presigned GET of an uploaded lesson video (the storage answers `Range` requests, so seeking works). */
export type VideoStream = { url: string; expires_in: number }

/** A caption track of a video block as a student sees it; its file comes from the captions endpoint. */
export type LearningCaptionTrack = Required<components["schemas"]["LearningCaptionTrackView"]>

/** The language of a WebVTT caption track. */
export type CaptionLang = LearningCaptionTrack["lang"]

/** Short-lived URLs of the WebVTT caption tracks of a video block. */
export type VideoCaptions = components["schemas"]["VideoCaptionsView"]

/**
 * A step ("lesson") as a student sees it. Its blocks are the squares of the step strip; `passed` is the green fill: a
 * text block once the lesson was viewed, a test block once an attempt passed, a flash card block once every card was
 * studied. Nothing is passed in a preview.
 */
export type StepView = {
  step_id: string
  revision_id: string
  title: string
  blocks: (
    | { id: string; type: "text"; html: string; passed: boolean }
    | {
        id: string
        type: "video"
        source: "link" | "upload"
        url: string
        file_id: string | null
        caption: string
        captions?: LearningCaptionTrack[]
        passed: boolean
      }
    | {
        id: string
        type: "test"
        rules: {
          questions: number
          attempts_left: number | null
          time_limit_sec: number | null
          passing_score_pct: number
        }
        best: AttemptResult | null
        open_attempt_id: string | null
        last_attempt_id?: string | null
        passed: boolean
        /** Points of a perfect attempt and the best result so far. */
        points_total: number
        points_earned: number
      }
    | {
        id: string
        type: "flashcards"
        cards_count: number
        due: number
        passed: boolean
      }
    | LearningH5PBlock
    | LearningInteractiveVideoBlock
    | LearningExamBlock
    | LearningCodeBlock
    | LearningHtmlBlock
    | LearningAiReviewBlock
  )[]
  completed: boolean
  preview: boolean
  blocks_total: number
  blocks_passed: number
  points_total: number
  points_earned: number
}

/**
 * One answer; the field depends on the question type: `option_ids` (choice, and sorting in the student's order),
 * `text` (text, formula, free; the source for code), `number`, `pairs` (matching: left id to right id), `cells`
 * (table: `"row:column"`), `texts` (blanks), `output` (code).
 */
export type Answer = {
  option_ids?: string[]
  text?: string
  number?: number
  pairs?: Record<string, string>
  cells?: string[]
  texts?: string[]
  output?: string
}

export type AttemptView = {
  id: string
  block_id: string
  attempt_no: number
  started_at: string
  deadline_at: string | null
  questions: {
    id: string
    type: string
    prompt: string
    points: number
    /** Null for text and number questions. */
    options?: { id: string; text: string }[] | null
    /** Matching: the left items in order and the right items shuffled for this attempt. */
    lefts?: { id: string; text: string }[] | null
    rights?: { id: string; text: string }[] | null
    table?: { rows: string[]; columns: string[] } | null
    /** Fill blanks: how many `{{n}}` blanks the prompt has. */
    blanks?: number | null
    /** Formula: the variable names allowed in the answer. */
    variables?: string[] | null
    code?: { language: string; starter: string; auto: boolean } | null
  }[]
  answers: Record<string, Answer>
  submitted_at: string | null
}

export type AttemptResult = {
  id: string
  score: number
  max_score: number
  passed: boolean
  submitted_at: string
  review:
    | {
        question_id: string
        correct: boolean
        /** Same shape as the student's answer: `{option_ids}`, `{text}` or `{number}`. */
        correct_answer?: Answer | null
        explanation?: string | null
      }[]
    | null
}

export type LmsCardStudy = {
  block_id: string
  card: { id: string; front: string; back: string } | null
  intervals: StudyNext["intervals"]
  counts: StudyNext["counts"]
}

export type CourseStudent = {
  user: PersonRef
  progress_pct: number
  completed_at: string | null
  attempts: {
    id: string
    step_id: string
    block_id: string
    score: number
    max_score: number
    passed: boolean
    submitted_at: string
  }[]
  /** Code and HTML widget results; the score is reported by the browser (`verified: false`). */
  widget_results: {
    step_id: string
    block_id: string
    score_pct: number
    passed: boolean
    verified: boolean
  }[]
}

export type AttemptReview = AttemptResult & {
  user: PersonRef
  variant: Record<string, unknown> | null
  answers: Record<string, Answer>
  questions: AttemptView["questions"]
  revision_id: string
  override_score: number | null
  override_comment: string | null
}

// --- Not fully specified in the contract (see the W0A report) ---

/**
 * `GET /v1/lms/my-courses`: the contract says "`CourseCard[]` (enrolled) + `managed: CourseCard[]`".
 * Assumed JSON: `{enrolled, managed}`.
 */
export type MyCourses = { enrolled: CourseCard[]; managed: CourseCard[] }

/** `POST /v1/lms/steps/{step_id}/viewed` returns `StepProgressItem`, which the contract does not define. */
export type StepProgressItem = {
  step_id: string
  viewed_at: string | null
  completed: boolean
}

// --- Request bodies and query parameters ---

export type CourseCatalogParams = { query?: string }
export type CourseJoinBody = { code: string }

export type MediaRedeemBody = { token: string }
export type MediaRedeem = { url: string; expires_in: number; title: string; tier: "anon" | "enrolled" }
export type MediaGrant = {
  id: string
  course_id: string
  step_id: string
  block_id: string
  created_at: string
  expires_at: string
  revoked_at: string | null
  redeem_count: number
}
export type MediaGrants = { items: MediaGrant[] }
export type AttemptAnswersBody = { answers: Record<string, Answer> }
/** `POST .../tests/{block_id}/check`: the guest attempt and its answers, kept by the browser until the check. */
export type GuestCheckBody = AttemptAnswersBody & { attempt_id: string }
export type AttemptOverrideBody = { score: number; comment: string }
export type LmsCardReviewBody = { rating: ReviewRating }
/** `preview=true` starts a preview attempt for staff with `view_drafts`. */
export type AttemptStartParams = { preview?: boolean }
