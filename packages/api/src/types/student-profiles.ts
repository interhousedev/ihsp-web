// Profile privacy of the signed-in student and the profile card other users open (contract 1.18).

/** `GET`/`PUT /v1/id/me/profile-privacy`; `confirmed_at` null means the student has not chosen yet. */
export type ProfilePrivacy = {
  show_photo: boolean
  show_certificates: boolean
  show_courses: boolean
  show_badges: boolean
  discoverable: boolean
  interests: string
  confirmed_at: string | null
}

/** The body of the PUT: every field but `confirmed_at`, which the server sets. */
export type ProfilePrivacyIn = Omit<ProfilePrivacy, "confirmed_at">

export type ProfileInterestsDraft = { interests: string }

export type StudentProfileCertificate = { id: string; title: string; issued_at: string; url: string | null }
export type StudentProfileCourse = { id: string; title: string; completed_at: string }
export type StudentProfileBadge = { id: string; title: string; image_url: string | null }

/** `GET /v1/sp/students/{user_id}/profile`; a null list or `interests` was hidden by the owner. */
export type PeerStudentProfile = {
  user_id: string
  full_name: string
  photo_url: string | null
  group: { id: string; name: string } | null
  rating_place: number | null
  certificates: StudentProfileCertificate[] | null
  courses_passed: StudentProfileCourse[] | null
  badges: StudentProfileBadge[] | null
  gpa: number | null
  interests: string | null
}

/** One hit of `GET /v1/sp/students/search`. */
export type StudentSearchHit = {
  user_id: string
  full_name: string
  group_name: string | null
  photo_url: string | null
}
