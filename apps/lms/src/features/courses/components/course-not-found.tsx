"use client"

import { isApiError } from "@ihsp/api"
import { useSession } from "@ihsp/auth"
import { useT } from "@ihsp/i18n"
import { Icons, StateView } from "@ihsp/ui"
import { LinkButton } from "../../shared/components/link-button"
import { hrefs } from "../../shared/utils/hrefs"
import { SignInButton } from "../../shell/components/sign-in-button"

/** A guest is refused or told "not found" for a course that is missing or not public: both read as "not found". */
export function isCourseUnavailable(error: unknown): boolean {
  return isApiError(error) && (error.status === 404 || error.status === 403 || error.status === 401)
}

/** The final state of a course address that no guest can open: what happened and where to go next. */
export function CourseNotFound() {
  const t = useT("course")
  const { status } = useSession()
  return (
    <StateView
      state="empty"
      icon={<Icons.search aria-hidden />}
      title={t("notFoundTitle")}
      description={t("notFoundDescription")}
      action={
        <>
          {status === "anonymous" ? <SignInButton /> : null}
          <LinkButton href={hrefs.catalog()} variant="outline" className="min-h-11 md:min-h-8">
            {t("allCourses")}
          </LinkButton>
        </>
      }
    />
  )
}
