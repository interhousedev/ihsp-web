// Profile privacy (student) and the student profile card / search (sp).

import { api } from "../client"
import { queryOptions, seg, type RequestOptions } from "../query"
import type {
  ProfileInterestsDraft,
  ProfilePrivacy,
  ProfilePrivacyIn,
  PeerStudentProfile,
  StudentSearchHit,
} from "../types/student-profiles"

/** The shortest search text the server answers (shorter ones are not sent). */
export const STUDENT_SEARCH_MIN_CHARS = 2

export const profilePrivacyKey = () => ["me", "profile-privacy"] as const

/** GET /v1/id/me/profile-privacy — student; 403 `identity/profile-privacy-student-only` for other roles. */
export function getMeProfilePrivacy(opts?: RequestOptions): Promise<ProfilePrivacy> {
  return api.get<ProfilePrivacy>("/v1/id/me/profile-privacy", opts)
}
export const getMeProfilePrivacyQuery = () =>
  queryOptions({ queryKey: profilePrivacyKey(), queryFn: ({ signal }) => getMeProfilePrivacy({ signal }) })

/** PUT /v1/id/me/profile-privacy — student; saves the choices and sets `confirmed_at`. */
export function putMeProfilePrivacy(body: ProfilePrivacyIn, opts?: RequestOptions): Promise<ProfilePrivacy> {
  return api.put<ProfilePrivacy>("/v1/id/me/profile-privacy", body, opts)
}

/** POST /v1/id/me/profile-privacy/interests/import-admission — interests drafted from the admission documents; 404 `identity/no-admission-data` when none. */
export function postMeProfileInterestsImport(opts?: RequestOptions): Promise<ProfileInterestsDraft> {
  return api.post<ProfileInterestsDraft>("/v1/id/me/profile-privacy/interests/import-admission", undefined, opts)
}

/** GET /v1/sp/students/{user_id}/profile — any signed-in student or staff. */
export function getStudentProfile(userId: string, opts?: RequestOptions): Promise<PeerStudentProfile> {
  return api.get<PeerStudentProfile>(`/v1/sp/students/${seg(userId)}/profile`, opts)
}
export const getStudentProfileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["sp", "student-profile", userId] as const,
    queryFn: ({ signal }) => getStudentProfile(userId, { signal }),
  })

/** GET /v1/sp/students/search?q= — at least 2 characters, at most 20 hits. */
export function searchStudents(q: string, opts?: RequestOptions): Promise<StudentSearchHit[]> {
  return api.get<StudentSearchHit[]>("/v1/sp/students/search", { ...opts, query: { q } })
}
export const searchStudentsQuery = (q: string) =>
  queryOptions({
    queryKey: ["sp", "student-search", q] as const,
    queryFn: ({ signal }) => searchStudents(q, { signal }),
  })
