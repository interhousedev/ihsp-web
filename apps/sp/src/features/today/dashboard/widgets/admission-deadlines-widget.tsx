"use client"

import { getAdmissionCalendarQuery } from "@ihsp/api"
import { getConfig } from "@ihsp/config"
import { useLocale, useT } from "@ihsp/i18n"
import { useQuery } from "@tanstack/react-query"
import type { Widget } from "../model"
import { CardEmpty, WidgetFrame } from "../widget-frame"
import { isNotApplicant, retryAdmission } from "./admission-access"
import { useNow } from "../../../shared/hooks/use-now"

const WINDOW_DAYS = 60
const URGENT_DAYS = 7
const DAY_MS = 86_400_000

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`

/** Whole days from today to `day` (`YYYY-MM-DD`). */
export function daysUntil(day: string, today = new Date()): number {
  const [y, m, d] = day.split("-").map(Number)
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  return Math.round((new Date(y!, m! - 1, d).getTime() - start) / DAY_MS)
}

/** The admission calendar of the next two months as a dated list; a deadline within 7 days is red. */
export function AdmissionDeadlinesWidget({ widget, editing }: { widget: Widget; editing?: boolean }) {
  const t = useT("today.dashboard")
  const locale = useLocale()
  const now = new Date(useNow(3_600_000))
  const range = { from: iso(now), to: iso(new Date(now.getTime() + WINDOW_DAYS * DAY_MS)) }
  const query = useQuery({ ...getAdmissionCalendarQuery(range, locale), retry: retryAdmission })
  const base = getConfig().ADMISSION_URL ?? ""
  if (query.isError && isNotApplicant(query.error)) return null
  const rows = Math.max(3, widget.size === "2x1" ? 3 : widget.size === "2x2" ? 7 : 15)
  const items = (query.data?.items ?? []).slice(0, rows)
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" })
  return (
    <WidgetFrame
      widget={widget}
      editing={editing}
      title={t("kinds.admission_deadlines")}
      href={base ? `${base}/deadlines/` : undefined}
      status={query.isPending ? "loading" : query.isError ? "error" : undefined}
      onRetry={() => void query.refetch()}
    >
      {items.length === 0 ? (
        <CardEmpty text={t("noDeadlines")} />
      ) : (
        <ul className="flex flex-col gap-1 text-xs">
          {items.map((entry) => {
            const urgent = daysUntil(entry.day) <= URGENT_DAYS
            return (
              <li key={entry.key} data-urgent={urgent || undefined} className="flex items-baseline gap-2">
                <time
                  dateTime={entry.day}
                  className={`w-14 shrink-0 font-medium tabular-nums ${urgent ? "text-red-600 dark:text-red-400" : ""}`}
                >
                  {fmt.format(new Date(`${entry.day}T00:00:00`))}
                </time>
                <span className="truncate">{entry.title}</span>
              </li>
            )
          })}
        </ul>
      )}
    </WidgetFrame>
  )
}
