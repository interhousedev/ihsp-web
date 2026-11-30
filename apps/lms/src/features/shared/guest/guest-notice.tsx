"use client"

import { useT } from "@ihsp/i18n"
import { Alert, AlertDescription, AlertTitle, Button } from "@ihsp/ui"
import { SignInButton } from "../../shell/components/sign-in-button"
import { dismissGuestNotice, useGuestProgress } from "./guest-progress"

/**
 * Shown to a guest on the first visit to a course: the progress lives only in this browser on this device and is lost
 * when the browser data is cleared. Closing it is remembered per course.
 */
export function GuestStorageNotice({ courseId }: { courseId: string }) {
  const t = useT("guestPlay")
  const { noticeDismissed } = useGuestProgress(courseId)
  if (noticeDismissed) return null
  return (
    <div className="px-4 pt-4 md:px-6">
      <Alert data-testid="guest-storage-notice">
        <AlertTitle>{t("noticeTitle")}</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          <p>{t("notice")}</p>
          <div className="flex flex-wrap gap-2">
            <SignInButton className="min-h-11 md:min-h-11" />
            <Button
              type="button"
              variant="outline"
              className="min-h-11 md:min-h-11"
              onClick={() => dismissGuestNotice(courseId)}
            >
              {t("dismiss")}
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    </div>
  )
}
