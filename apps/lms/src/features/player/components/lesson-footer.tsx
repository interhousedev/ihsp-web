"use client"

import { useT } from "@ihsp/i18n"
import { Button, Icons, buttonVariants, cn } from "@ihsp/ui"
import Link from "next/link"
import { LinkButton } from "../../shared/components/link-button"
import type { NavTarget } from "../utils/block-nav"

/**
 * The bar under the open step: "Previous" on the left and the green "Next step" on the right. Inside a lesson the buttons
 * walk its steps; at the ends they lead to the neighbour lessons, and after the last lesson "Finish" returns to the
 * course page.
 */
export function LessonFooter({
  previous,
  next,
  hrefFor,
  finishHref,
  blocked = 0,
}: {
  previous: NavTarget | null
  next: NavTarget | null
  hrefFor: (target: NavTarget) => string
  finishHref: string
  /** Unanswered required video questions on the open step: they hold back Next and Finish. */
  blocked?: number
}) {
  const t = useT("player")
  return (
    <nav
      aria-label={t("lessonNavigation")}
      className="bg-muted/40 flex items-center justify-between gap-3 border-t px-4 py-3 md:px-6"
    >
      {previous ? (
        <LinkButton
          href={hrefFor(previous)}
          prefetch={false}
          rel="prev"
          variant="outline"
          className="min-h-11 md:min-h-9"
        >
          <Icons.chevronLeft aria-hidden />
          {t("previous")}
        </LinkButton>
      ) : (
        <span />
      )}
      {blocked > 0 ? (
        <div className="flex flex-col items-end gap-1">
          <Button
            type="button"
            disabled
            aria-describedby="required-pending"
            className="bg-muted text-muted-foreground min-h-11 px-5 disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 md:min-h-9"
          >
            {next ? (next.kind === "step" ? t("nextStep") : t("nextLesson")) : t("finish")}
          </Button>
          <p id="required-pending" role="status" className="text-muted-foreground text-end text-xs">
            {t("requiredPending", { count: blocked })}
          </p>
        </div>
      ) : next ? (
        <Link
          href={hrefFor(next)}
          prefetch={false}
          rel="next"
          className={cn(buttonVariants(), "min-h-11 px-5 text-sm font-semibold md:min-h-9")}
        >
          {next.kind === "step" ? t("nextStep") : t("nextLesson")}
          <Icons.chevronRight aria-hidden />
        </Link>
      ) : (
        <Link href={finishHref} className={cn(buttonVariants(), "min-h-11 px-5 text-sm font-semibold md:min-h-9")}>
          {t("finish")}
          <Icons.chevronRight aria-hidden />
        </Link>
      )}
    </nav>
  )
}
