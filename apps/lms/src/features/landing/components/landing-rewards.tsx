"use client"

import type { CourseLanding } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { Icons } from "@ihsp/ui"
import Link from "next/link"
import { hrefs } from "../../shared/utils/hrefs"

/** The course badges with what earns each one, and the certificate levels; nothing when the course has neither. */
export function LandingRewards({ landing }: { landing: Pick<CourseLanding, "badges" | "certificate_tiers"> }) {
  const t = useT("courseRewards")
  const badges = landing.badges ?? []
  const tiers = landing.certificate_tiers ?? []
  if (badges.length === 0 && tiers.length === 0) return null
  return (
    <section aria-labelledby="course-rewards" className="flex flex-col gap-4" data-testid="course-rewards">
      <h2 id="course-rewards" className="text-xl font-semibold">
        {t("title")}
      </h2>
      {badges.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">{t("badges")}</h3>
          <ul className="grid gap-3 sm:grid-cols-2">
            {badges.map((badge) => (
              <li key={badge.id} className="flex min-w-0 items-start gap-3 rounded-lg border p-3">
                {badge.image_url ? (
                  <img src={badge.image_url} alt="" className="size-12 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="bg-muted flex size-12 shrink-0 items-center justify-center rounded-full" aria-hidden>
                    <Icons.sparkles className="size-6" />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-semibold break-words">{badge.title}</p>
                  <p className="text-muted-foreground text-sm break-words">{badge.requirement}</p>
                  {badge.description ? <p className="text-sm break-words">{badge.description}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {tiers.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">{t("tiers")}</h3>
          <ul className="flex flex-col gap-1 text-sm">
            {tiers.map((tier) => (
              <li key={tier.key}>
                {tier.min_pct === null
                  ? t("tierCompletion", { label: tier.label })
                  : t("tierFrom", { label: tier.label, pct: tier.min_pct })}
                {tier.require_optional ? t("tierOptional") : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}

/** The (i) button of the Duo skin that opens the course details page. */
export function CourseAboutButton({ courseId }: { courseId: string }) {
  const t = useT("courseRewards")
  return (
    <Link
      href={hrefs.courseInfo(courseId)}
      prefetch={false}
      aria-label={t("about")}
      title={t("about")}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 font-extrabold"
    >
      <Icons.info className="size-5" aria-hidden />
    </Link>
  )
}
