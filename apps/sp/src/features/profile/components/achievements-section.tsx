"use client"

import { getSpMyAchievementsQuery, type StudentAchievementsResponse } from "@ihsp/api"
import { QueryState } from "@ihsp/features-core"
import { useLocale, useT } from "@ihsp/i18n"
import { useQuery } from "@tanstack/react-query"

const STAT_KEYS = ["courses_enrolled", "courses_completed", "badges", "certificates"] as const

/** The student's own achievements: counts, courses with progress, LMS badges and certificates (school and LMS). */
export function AchievementsSection() {
  const t = useT("profile.achievements")
  const query = useQuery(getSpMyAchievementsQuery())
  return (
    <section aria-labelledby="achievements-title" className="flex flex-col gap-3">
      <h2 id="achievements-title" className="text-xl font-semibold">
        {t("title")}
      </h2>
      <QueryState query={query} rows={3}>
        {(data) => <AchievementsBody data={data} />}
      </QueryState>
    </section>
  )
}

function AchievementsBody({ data }: { data: StudentAchievementsResponse }) {
  const t = useT("profile.achievements")
  const locale = useLocale()
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const { courses, badges, certificates, stats } = data
  if (courses.length + badges.length + certificates.length === 0)
    return <p className="text-muted-foreground text-sm">{t("empty")}</p>
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STAT_KEYS.map((key) => (
          <div key={key} className="bg-card flex flex-col gap-0.5 rounded-card border p-3">
            <dd className="text-2xl font-semibold tabular-nums">{stats[key]}</dd>
            <dt className="text-muted-foreground text-xs">{t(`stats.${key}`)}</dt>
          </div>
        ))}
      </dl>
      {courses.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("courses")}</h3>
          <ul className="flex flex-col gap-2">
            {courses.map((course) => (
              <li key={course.course_id} className="bg-card flex flex-col gap-1.5 rounded-card border p-3">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{course.title}</span>
                  <span className="tabular-nums">{course.progress_pct}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={course.title}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={course.progress_pct}
                  className="bg-muted h-1.5 overflow-hidden rounded-full"
                >
                  <div className="bg-primary h-full" style={{ width: `${course.progress_pct}%` }} />
                </div>
                {course.completed ? <span className="text-muted-foreground text-xs">{t("completed")}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {badges.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("badges")}</h3>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {badges.map((badge) => (
              <li
                key={badge.id}
                className="bg-card flex flex-col items-center gap-1 rounded-card border p-3 text-center"
              >
                {badge.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={badge.image_url} alt={badge.title} className="size-14 object-contain" />
                ) : null}
                <span className="text-sm font-medium">{badge.title}</span>
                {badge.course_title ? (
                  <span className="text-muted-foreground text-xs">{badge.course_title}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {certificates.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("certificates")}</h3>
          <ul className="flex flex-col gap-2">
            {certificates.map((cert) => (
              <li
                key={cert.id}
                className="bg-card flex flex-wrap items-center justify-between gap-2 rounded-card border p-3 text-sm"
              >
                {cert.url ? (
                  <a
                    href={cert.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    {cert.title}
                  </a>
                ) : (
                  <span className="font-medium">{cert.title}</span>
                )}
                <span className="text-muted-foreground text-xs">
                  {t(`source.${cert.source}`)}
                  {cert.issued_at ? ` · ${fmt.format(new Date(cert.issued_at))}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
