// Shared primitives of backend/openapi/openapi.json.

export type Role =
  | "student"
  | "teacher"
  | "admin"
  | "lms_admin"
  | "lms_creator"
  | "lms_partner"
  | "librarian"
  | "counselor"
  | "mentor"
  | "transcript_officer"
  | "activities_admin"

export type PersonRef = { id: string; first_name: string; last_name: string }
/** `name` is in the caller's locale with fallback uz -> ru -> en. */
/** `short_name` is null for subjects created without one (admin timetable responses). */
export type SubjectRef = { id: string; name: string; short_name: string | null }
/** Student and composition views can send `null` for `name` and `slug` (the room is not shown to them). */
export type RoomRefLite = { id: string; slug: string | null; name: string | null }

/** `Page<T>` with `?cursor=&limit=` (default 20, max 100). */
export type Page<T> = { items: T[]; next_cursor: string | null }
export type PageParams = { cursor?: string; limit?: number }

/** `?from=&to=` date range (`YYYY-MM-DD`). */
export type DateRangeParams = { from?: string; to?: string }

/** Marker for `202`/`204` responses without a body. */
export type NoContent = void

/** `{redirect_to}` returned by Hydra challenge endpoints. */
export type RedirectResponse = { redirect_to: string }

/** `ReviewRating` is shared by personal flash cards and LMS card blocks. */
export type ReviewRating = "again" | "hard" | "medium" | "easy"

/** Marks and attendance state of a student at a lesson. */
export type AttendanceState = "present" | "late" | "absent" | "excused" | "not_taken"

/** The excuse that covers an absence; `id` is null for a teacher's own mark. */
export type ExcuseRef = { id: string | null; template_code: string; origin: "request" | "curator" | "teacher" }

/** Subgroup number of a group, or no subgroup. */
export type Subgroup = 1 | 2 | null
