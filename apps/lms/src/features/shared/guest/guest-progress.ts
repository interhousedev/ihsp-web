"use client"

import type {
  Answer,
  AttemptResult,
  AttemptView,
  CoursePage,
  LearnerOutlineSection,
  OutlineSection,
  StepView,
  WebFiles,
} from "@ihsp/api"
import { useCallback, useSyncExternalStore } from "react"
import type { CourseProgress } from "../utils/course-progress"

/**
 * The progress of a guest (nobody signed in) in one course, kept only in this browser's `localStorage`. The server
 * stores nothing for a guest: tests are graded and returned, and the browser keeps the result. Clearing the browser
 * data loses it. The key is versioned; a record of another version or broken JSON reads as empty.
 */
export const GUEST_PROGRESS_VERSION = 1
const KEY_PREFIX = `ihsp.lms.guest.v${GUEST_PROGRESS_VERSION}.`
const CHANGE_EVENT = "ihsp:guest-progress"

export type GuestTestRecord = {
  result: AttemptResult
  questions: AttemptView["questions"]
  answers: Record<string, Answer>
}

export type GuestCodeDraft = { source: string; stdin: string; files?: WebFiles }

export type GuestCourseProgress = {
  v: typeof GUEST_PROGRESS_VERSION
  /** Blocks the guest passed (a viewed text, a passed test, a fully passed code task), by step. */
  passed: Record<string, string[]>
  /** Steps whose every block a guest can do is passed. */
  completed: string[]
  /** The last result of each test block. */
  tests: Record<string, GuestTestRecord>
  /** The best server-graded score of each code block (0–100). */
  code: Record<string, { score: number; completed: boolean }>
  drafts: Record<string, GuestCodeDraft>
  /** The "stored only in this browser" notice was closed. */
  noticeDismissed: boolean
}

type Block = StepView["blocks"][number]

/** How a guest meets a block: reads it, takes it (test, server-graded code) or must sign in. */
export type GuestBlockMode = "view" | "test" | "code" | "signIn"

export function guestBlockMode(block: Block): GuestBlockMode {
  switch (block.type) {
    case "text":
    case "html":
      return "view"
    case "video":
      return block.file_id ? "signIn" : "view"
    case "test":
      return "test"
    case "code":
      // Browser grading needs the hidden tests of a signed-in learner; a guest still runs the code.
      return block.graded && block.grading === "isolated" ? "code" : "view"
    default:
      // Flash cards, H5P, interactive video, exams (essays, files) and AI review keep a learner's record.
      return "signIn"
  }
}

export function emptyGuestProgress(): GuestCourseProgress {
  return {
    v: GUEST_PROGRESS_VERSION,
    passed: {},
    completed: [],
    tests: {},
    code: {},
    drafts: {},
    noticeDismissed: false,
  }
}

const keyOf = (courseId: string) => `${KEY_PREFIX}${courseId}`

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

/** A map field of the stored JSON: an object, not an array or `null`. */
const isMap = (value: unknown): boolean => typeof value === "object" && value !== null && !Array.isArray(value)

/** Parses a stored record; anything unexpected becomes an empty progress rather than an error. */
export function parseGuestProgress(raw: string | null): GuestCourseProgress {
  if (!raw) return emptyGuestProgress()
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return emptyGuestProgress()
  }
  if (!isMap(value)) return emptyGuestProgress()
  // This browser wrote the record; the version and each field's kind are checked, the entries are trusted.
  const stored = value as Partial<GuestCourseProgress>
  if (stored.v !== GUEST_PROGRESS_VERSION) return emptyGuestProgress()
  const empty = emptyGuestProgress()
  const passed: Record<string, string[]> = {}
  if (isMap(stored.passed))
    for (const [step, ids] of Object.entries(stored.passed as Record<string, unknown>))
      if (Array.isArray(ids)) passed[step] = ids.filter((id): id is string => typeof id === "string")
  return {
    v: GUEST_PROGRESS_VERSION,
    passed,
    completed: Array.isArray(stored.completed) ? stored.completed.filter((id) => typeof id === "string") : [],
    tests: isMap(stored.tests) ? (stored.tests ?? empty.tests) : empty.tests,
    code: isMap(stored.code) ? (stored.code ?? empty.code) : empty.code,
    drafts: isMap(stored.drafts) ? (stored.drafts ?? empty.drafts) : empty.drafts,
    noticeDismissed: stored.noticeDismissed === true,
  }
}

// One parsed snapshot per raw string keeps `useSyncExternalStore` stable between renders.
const snapshots = new Map<string, { raw: string | null; value: GuestCourseProgress }>()

export function readGuestProgress(courseId: string): GuestCourseProgress {
  let raw: string | null = null
  try {
    raw = storage()?.getItem(keyOf(courseId)) ?? null
  } catch {
    raw = null
  }
  const cached = snapshots.get(courseId)
  if (cached && cached.raw === raw) return cached.value
  const value = parseGuestProgress(raw)
  snapshots.set(courseId, { raw, value })
  return value
}

/** Writes the progress; a full or blocked storage keeps the session going in memory and reports `false`. */
export function updateGuestProgress(
  courseId: string,
  change: (current: GuestCourseProgress) => GuestCourseProgress,
): boolean {
  const next = change(readGuestProgress(courseId))
  const raw = JSON.stringify(next)
  let saved = false
  try {
    const store = storage()
    if (store) {
      store.setItem(keyOf(courseId), raw)
      saved = true
    }
  } catch {
    saved = false
  }
  snapshots.set(courseId, { raw: saved ? raw : (snapshots.get(courseId)?.raw ?? null), value: next })
  if (!saved) memoryOnly.add(courseId)
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: courseId }))
  return saved
}

// Courses whose last write failed: the snapshot in memory is newer than the storage, so reads keep it.
const memoryOnly = new Set<string>()

function snapshotOf(courseId: string): GuestCourseProgress {
  if (memoryOnly.has(courseId)) {
    const cached = snapshots.get(courseId)
    if (cached) return cached.value
  }
  return readGuestProgress(courseId)
}

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => undefined
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

const SERVER_SNAPSHOT = emptyGuestProgress()

/** The guest's progress in a course, live across components and tabs. */
export function useGuestProgress(courseId: string): GuestCourseProgress {
  const get = useCallback(() => snapshotOf(courseId), [courseId])
  return useSyncExternalStore(subscribe, get, () => SERVER_SNAPSHOT)
}

/** Marks one block passed and recomputes whether its step is complete. */
export function recordGuestBlock(courseId: string, step: StepView, blockId: string): boolean {
  return updateGuestProgress(courseId, (current) => {
    const already = current.passed[step.step_id] ?? []
    const passedIds = already.includes(blockId) ? already : [...already, blockId]
    return withStep(current, step, passedIds)
  })
}

function withStep(current: GuestCourseProgress, step: StepView, passedIds: string[]): GuestCourseProgress {
  const countable = step.blocks.filter((block) => guestBlockMode(block) !== "signIn")
  const done = countable.length > 0 && countable.every((block) => passedIds.includes(block.id))
  const completed = current.completed.filter((id) => id !== step.step_id)
  return {
    ...current,
    passed: { ...current.passed, [step.step_id]: passedIds },
    completed: done ? [...completed, step.step_id] : completed,
  }
}

/** Keeps the best attempt of a test block, with its answers for the review. */
export function saveGuestTest(courseId: string, blockId: string, record: GuestTestRecord): boolean {
  return updateGuestProgress(courseId, (current) => {
    const previous = current.tests[blockId]
    const kept = previous && previous.result.score > record.result.score ? previous : record
    return { ...current, tests: { ...current.tests, [blockId]: kept } }
  })
}

export function saveGuestCode(courseId: string, blockId: string, score: number, completed: boolean): boolean {
  return updateGuestProgress(courseId, (current) => {
    const best = current.code[blockId]
    const keep = best && best.score >= score
    return keep
      ? current
      : {
          ...current,
          code: { ...current.code, [blockId]: { score, completed: completed || Boolean(best?.completed) } },
        }
  })
}

export function saveGuestDraft(courseId: string, blockId: string, draft: GuestCodeDraft): boolean {
  return updateGuestProgress(courseId, (current) => ({ ...current, drafts: { ...current.drafts, [blockId]: draft } }))
}

export function dismissGuestNotice(courseId: string): boolean {
  return updateGuestProgress(courseId, (current) => ({ ...current, noticeDismissed: true }))
}

/** The step with the guest's local passes and test results in place of the empty server state. */
export function withGuestBlocks(step: StepView, progress: GuestCourseProgress): StepView {
  const passedIds = progress.passed[step.step_id] ?? []
  return {
    ...step,
    blocks: step.blocks.map((block) => {
      const passed = passedIds.includes(block.id)
      if (block.type === "test") {
        const record = progress.tests[block.id]
        return record ? { ...block, passed, best: record.result } : { ...block, passed }
      }
      if (block.type === "code") {
        const best = progress.code[block.id]
        return best
          ? { ...block, passed, result: { score: best.score, max_score: 100, completed: best.completed } }
          : { ...block, passed }
      }
      return { ...block, passed }
    }) as StepView["blocks"],
  }
}

/** The outline with the guest's completed steps marked. */
export function withGuestOutline<T extends OutlineSection | LearnerOutlineSection>(
  outline: T[] | null,
  progress: GuestCourseProgress,
): T[] | null {
  if (!outline) return null
  const done = new Set(progress.completed)
  return outline.map((section) => ({
    ...section,
    steps: section.steps.map((item) => ({ ...item, completed: done.has(item.step_id) })),
  }))
}

/** The sidebar progress of a guest: lessons completed on this device; points are not counted. */
export function guestCourseProgress(course: CoursePage | null, progress: GuestCourseProgress): CourseProgress | null {
  if (!course) return null
  const ids = new Set(course.outline.flatMap((section) => section.steps.map((item) => item.step_id)))
  const done = progress.completed.filter((id) => ids.has(id)).length
  const total = course.steps_count
  return { done, total, percent: total > 0 ? Math.round((done / total) * 100) : 0, points: null }
}
