"use client"

import type { StudentAchievementsResponse } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { Pill, Progress, Skeleton, StateView } from "@ihsp/ui"
import type { UseQueryResult } from "@tanstack/react-query"
import { useMyAchievements, useStudentAchievements } from "../achievements-api"

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="bg-card rounded-card flex flex-col gap-0.5 border p-3">
      <span className="text-xl font-semibold tabular-nums">{value}</span>
      <span className="text-muted-foreground text-xs">{label}</span>
    </div>
  )
}

/** LMS achievements: counts, course progress, badges and certificates. Shared by the student and the counselor view. */
export function AchievementsBlock({ query }: { query: UseQueryResult<StudentAchievementsResponse> }) {
  const t = useT("achievements")
  if (query.isPending) return <Skeleton className="h-40 w-full" />
  if (query.isError) return <StateView state="error" error={query.error} onRetry={() => void query.refetch()} />
  const { stats, courses, badges, certificates } = query.data
  const empty = courses.length + badges.length + certificates.length === 0
  return (
    <section aria-labelledby="achievements-title" className="flex min-w-0 flex-col gap-4">
      <h2 id="achievements-title" className="text-lg font-semibold tracking-tight">
        {t("title")}
      </h2>
      {empty ? (
        <p className="text-muted-foreground text-sm">{t("empty")}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat value={stats.courses_enrolled} label={t("enrolled")} />
            <Stat value={stats.courses_completed} label={t("completed")} />
            <Stat value={stats.badges} label={t("badges")} />
            <Stat value={stats.certificates} label={t("certificates")} />
          </div>
          {courses.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {courses.map((course) => (
                <li key={course.course_id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium">{course.title}</span>
                    <span className="text-muted-foreground tabular-nums">{course.progress_pct}%</span>
                  </div>
                  <Progress value={course.progress_pct} aria-label={course.title} />
                </li>
              ))}
            </ul>
          ) : null}
          {badges.length > 0 ? (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">{t("badgesTitle")}</h3>
              <ul className="flex flex-wrap gap-3">
                {badges.map((badge) => (
                  <li key={badge.id} className="bg-card flex items-center gap-2 rounded-card border p-2 text-sm">
                    {badge.image_url ? <img src={badge.image_url} alt="" className="size-8 rounded" /> : null}
                    <span className="flex flex-col">
                      <span className="font-medium">{badge.title}</span>
                      {badge.course_title ? (
                        <span className="text-muted-foreground text-xs">{badge.course_title}</span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {certificates.length > 0 ? (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">{t("certificatesTitle")}</h3>
              <ul className="flex flex-col gap-2">
                {certificates.map((cert) => (
                  <li key={cert.id} className="flex flex-wrap items-center gap-2 text-sm">
                    {cert.url ? (
                      <a href={cert.url} target="_blank" rel="noreferrer" className="font-medium hover:underline">
                        {cert.title}
                      </a>
                    ) : (
                      <span className="font-medium">{cert.title}</span>
                    )}
                    <Pill>{t(`source.${cert.source}`)}</Pill>
                    {cert.issued_at ? <span className="text-muted-foreground">{cert.issued_at}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}

export function MyAchievements() {
  return <AchievementsBlock query={useMyAchievements()} />
}

export function StudentAchievements({ studentId }: { studentId: string }) {
  return <AchievementsBlock query={useStudentAchievements(studentId)} />
}
