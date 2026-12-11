// Own achievements (`/v1/sp/me/achievements`): LMS progress, badges and certificates.

export type AchievementCourse = {
  course_id: string
  title: string
  progress_pct: number
  completed: boolean
  cover_url: string | null
}

export type AchievementBadge = {
  id: string
  title: string
  image_url: string | null
  awarded_at: string
  course_title: string | null
}

export type AchievementCertificate = {
  id: string
  title: string
  source: "lms" | "school"
  issued_at: string | null
  url: string | null
}

export type AchievementStats = {
  courses_enrolled: number
  courses_completed: number
  badges: number
  certificates: number
}

export type StudentAchievementsResponse = {
  courses: AchievementCourse[]
  badges: AchievementBadge[]
  certificates: AchievementCertificate[]
  stats: AchievementStats
}
