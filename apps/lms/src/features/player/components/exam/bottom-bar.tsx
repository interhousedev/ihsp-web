"use client"

import { useT } from "@ihsp/i18n"
import { Icons } from "@ihsp/ui"

const PILL =
  "min-h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-40 md:min-h-9 dark:bg-white dark:text-neutral-900"

export function ExamBottomBar({
  studentName,
  label,
  navOpen,
  onToggleNav,
  allowBack,
  backDisabled,
  onBack,
  last,
  submitting,
  onNext,
}: {
  studentName: string
  /** Text of the centre pill: "Question X of N" or the review page title. */
  label: string
  navOpen: boolean
  onToggleNav: () => void
  /** Without going back the "Back" button is not shown at all. */
  allowBack: boolean
  backDisabled: boolean
  onBack: () => void
  /** On the review page "Next" becomes "Submit". */
  last: boolean
  submitting: boolean
  onNext: () => void
}) {
  const t = useT("examPlayer")
  return (
    <footer
      className="bg-background z-[57] flex shrink-0 items-center justify-between gap-2 border-t border-dashed px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      data-exam-bottom-bar
    >
      <span className="hidden min-w-0 flex-1 truncate text-sm font-semibold md:inline">{studentName}</span>
      <button
        type="button"
        className={`${PILL} flex min-w-0 shrink items-center gap-1`}
        aria-expanded={navOpen}
        onClick={onToggleNav}
      >
        <span className="truncate whitespace-nowrap">{label}</span>
        <Icons.chevronUp
          aria-hidden
          className={`size-4 shrink-0 transition-transform ${navOpen ? "rotate-180" : ""}`}
        />
      </button>
      <div className="flex flex-1 shrink-0 items-center justify-end gap-2">
        {allowBack ? (
          <button type="button" className={PILL} disabled={backDisabled} onClick={onBack}>
            {t("back")}
          </button>
        ) : (
          <span className="text-muted-foreground hidden text-xs lg:inline">{t("backLocked")}</span>
        )}
        <button type="button" className={PILL} disabled={last && submitting} onClick={onNext}>
          {last ? t("submitModule") : t("next")}
        </button>
      </div>
    </footer>
  )
}
