"use client"

import { isApiError, type CourseCard } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { Badge, Button, Card, CardContent, Icons, Progress, cn } from "@ihsp/ui"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { ReactNode } from "react"
import { toast } from "sonner"
import { useEnroll } from "../../courses/hooks/use-enroll"
import { hrefs } from "../utils/hrefs"
import { LinkButton } from "./link-button"
import { CourseCover } from "./course-cover"

/**
 * Every card opens the one course page; it shows the enrolled view or the join view itself. The link never depends on
 * `progress_pct`, so enrolling (which refreshes the catalog) cannot leave a card pointing at the wrong page.
 */
export function courseCardHref(course: Pick<CourseCard, "slug">): string {
  return hrefs.course(course.slug)
}

/** Default card action: sign up, open (enrolled) or the closed label; nothing when the viewer's state is unknown. */
function CourseCardAction({ course }: { course: CourseCard }) {
  const t = useT("courseCard")
  const router = useRouter()
  const enroll = useEnroll(course.slug)
  const wrap = "relative z-10 mt-auto flex flex-wrap gap-2 pt-3"
  if (course.enrolled) {
    return (
      <div className={wrap}>
        <LinkButton href={courseCardHref(course)} className="min-h-11 font-semibold md:min-h-8">
          {t("open")}
        </LinkButton>
      </div>
    )
  }
  if (course.can_enrol) {
    return (
      <div className={wrap}>
        <Button
          className="min-h-11 font-semibold md:min-h-8"
          disabled={enroll.isPending}
          onClick={() =>
            enroll.mutate(course.id, {
              onSuccess: () =>
                router.push(
                  course.first_step_id ? hrefs.step(course.slug, course.first_step_id) : hrefs.course(course.slug),
                ),
              onError: (error) => {
                if (isApiError(error) && error.type === "lms/enrolment_closed") toast.error(t("closedError"))
                else toast.error(error instanceof Error ? error.message : t("closedError"))
              },
            })
          }
        >
          {t("signUp")}
        </Button>
      </div>
    )
  }
  if (course.enrolled === false && course.can_enrol === false) {
    return <p className="text-muted-foreground relative z-10 mt-auto pt-3 text-xs">{t("closed")}</p>
  }
  return null
}

/**
 * A course card like Stepik's: the cover, the title, a short description and the number of lessons; enrolled courses add
 * the progress bar. The whole card opens the course page (the title link is stretched over it); `actions` sit above that
 * link.
 */
export function CourseCardView({
  course,
  actions,
  className,
}: {
  course: CourseCard
  actions?: ReactNode
  className?: string
}) {
  const t = useT("courseCard")
  const ta = useT("access")
  const href = courseCardHref(course)
  return (
    <Card
      className={cn(
        "relative gap-0 overflow-hidden pt-0 transition-shadow hover:shadow-md has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring",
        className,
      )}
    >
      <CourseCover title={course.title} url={course.cover_url} accent={course.accent_color} />
      <CardContent className="flex flex-1 flex-col gap-2 pt-4">
        <h2 className="text-base leading-snug font-semibold break-words">
          <Link
            href={href}
            className="outline-none after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:underline"
          >
            {course.title}
          </Link>
        </h2>
        {course.summary || course.description ? (
          <p className="text-muted-foreground line-clamp-2 text-sm">{course.summary || course.description}</p>
        ) : null}
        <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span>{t("lessons", { count: course.steps_count })}</span>
          {course.locked ? (
            <Badge variant="outline">
              <Icons.lock aria-hidden />
              {ta("locked")}
            </Badge>
          ) : null}
          {course.visibility === "invite" ? (
            <Badge variant="outline">
              <Icons.lock aria-hidden />
              {t("invite")}
            </Badge>
          ) : null}
        </p>
        {course.progress_pct !== null ? (
          <Progress value={course.progress_pct} aria-label={t("progress")} className="mt-1 gap-1">
            <span className="text-muted-foreground ms-auto text-xs tabular-nums">{course.progress_pct}%</span>
          </Progress>
        ) : null}
        {actions ? (
          <div data-testid="course-card-actions" className="relative z-10 mt-auto flex flex-wrap gap-2 pt-3">
            {actions}
          </div>
        ) : (
          <CourseCardAction course={course} />
        )}
      </CardContent>
    </Card>
  )
}
