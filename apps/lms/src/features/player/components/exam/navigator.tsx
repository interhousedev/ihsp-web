"use client"

import { useT } from "@ihsp/i18n"
import { useEffect, useRef } from "react"
import { useEscapeKey } from "./use-escape-key"

export type NavQuestion = { id: string; n: number; answered: boolean; marked: boolean }

const BOX = "relative flex h-9 w-full items-center justify-center rounded-md border text-sm font-medium"

function PinIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" className={className} fill="currentColor">
      <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
    </svg>
  )
}

function BookmarkIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" className={className} fill="currentColor">
      <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
    </svg>
  )
}

function Legend() {
  const t = useT("examPlayer")
  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <li className="flex items-center gap-1">
        <PinIcon />
        {t("navCurrent")}
      </li>
      <li className="flex items-center gap-1">
        <span aria-hidden="true" className="inline-block h-3.5 w-3.5 rounded-sm border border-dashed border-current" />
        {t("navUnanswered")}
      </li>
      <li className="flex items-center gap-1">
        <BookmarkIcon className="text-destructive" />
        {t("navForReview")}
      </li>
    </ul>
  )
}

function Grid({
  questions,
  currentId,
  onGo,
}: {
  questions: NavQuestion[]
  currentId?: string
  onGo: (id: string) => void
}) {
  const t = useT("examPlayer")
  return (
    <ul className="grid grid-cols-5 gap-2 sm:grid-cols-10">
      {questions.map((q) => {
        const label = [
          t("navQuestion", { n: q.n }),
          q.answered ? t("navAnswered") : t("navUnansweredState"),
          ...(q.marked ? [t("navMarkedState")] : []),
        ].join(", ")
        const current = q.id === currentId
        return (
          <li key={q.id} className="relative pt-4">
            {current ? <PinIcon className="absolute left-1/2 top-0 -translate-x-1/2 text-primary" /> : null}
            <button
              type="button"
              aria-label={label}
              aria-current={current ? "true" : undefined}
              data-answered={q.answered}
              onClick={() => onGo(q.id)}
              className={`${BOX} ${
                q.answered
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-dashed border-foreground/60 bg-background text-foreground"
              }`}
            >
              {q.n}
              {q.marked ? <BookmarkIcon className="absolute -right-1 -top-1.5 text-destructive" /> : null}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

const FOCUSABLE = "button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])"

export function ExamNavigator({
  questions,
  currentId,
  title,
  onGo,
  onReview,
  onClose,
}: {
  questions: NavQuestion[]
  currentId: string
  title: string
  onGo: (id: string) => void
  onReview: () => void
  onClose: () => void
}) {
  const t = useT("examPlayer")
  const ref = useRef<HTMLDivElement>(null)
  useEscapeKey(onClose)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    return () => previous?.focus?.()
  }, [])
  const trap = (event: React.KeyboardEvent) => {
    if (event.key !== "Tab" || !ref.current) return
    const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    const first = items[0]
    const last = items[items.length - 1]
    if (!first || !last) return
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- backdrop click is a mouse shortcut; Esc and the close button are the keyboard path
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 sm:pb-16" onMouseDown={onClose}>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- keeps backdrop clicks out; the focus trap handles keys */}
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={trap}
        onMouseDown={(event) => event.stopPropagation()}
        className="flex max-h-[85dvh] w-full flex-col gap-4 overflow-y-auto rounded-t-card border bg-background p-4 shadow-xl sm:max-w-3xl sm:rounded-card"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{title}</h2>
          <button
            type="button"
            aria-label={t("navClose")}
            onClick={onClose}
            className="rounded-md p-1 text-xl leading-none"
          >
            ×
          </button>
        </div>
        <Legend />
        <Grid questions={questions} currentId={currentId} onGo={onGo} />
        <button
          type="button"
          onClick={onReview}
          className="self-center rounded-full border border-primary px-5 py-1.5 text-sm font-medium text-primary"
        >
          {t("navGoToReview")}
        </button>
      </div>
    </div>
  )
}

export function ExamReviewPage({
  questions,
  title,
  onGo,
  onSubmit,
}: {
  questions: NavQuestion[]
  title: string
  onGo: (id: string) => void
  onSubmit: () => void
}) {
  const t = useT("examPlayer")
  const unanswered = questions.filter((q) => !q.answered).length
  const marked = questions.filter((q) => q.marked).length
  return (
    <section aria-label={title} className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <h2 className="text-xl font-semibold">{t("navCheckWork")}</h2>
      <Legend />
      <Grid questions={questions} onGo={onGo} />
      <p role="status" className="text-sm">
        {t("navUnansweredCount", { n: unanswered })} · {t("navMarkedCount", { n: marked })}
      </p>
      <button
        type="button"
        onClick={onSubmit}
        className="self-end rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
      >
        {t("navSubmit")}
      </button>
    </section>
  )
}
