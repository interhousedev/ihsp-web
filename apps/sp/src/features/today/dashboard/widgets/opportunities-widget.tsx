"use client"

import { getAdmissionOpportunitiesQuery } from "@ihsp/api"
import { getConfig } from "@ihsp/config"
import { useLocale, useT } from "@ihsp/i18n"
import { useQuery } from "@tanstack/react-query"
import type { Widget } from "../model"
import { CardEmpty, WidgetFrame } from "../widget-frame"
import { isNotApplicant, retryAdmission } from "./admission-access"
import { HScroller } from "./h-scroller"

/** Admission opportunities with the nearest deadline first, in a row that scrolls sideways; hidden for a non-applicant. */
export function OpportunitiesWidget({ widget, editing }: { widget: Widget; editing?: boolean }) {
  const t = useT("today.dashboard")
  const locale = useLocale()
  const query = useQuery({ ...getAdmissionOpportunitiesQuery({ sort: "deadline", limit: 12 }), retry: retryAdmission })
  const base = getConfig().ADMISSION_URL ?? ""
  if (query.isError && isNotApplicant(query.error)) return null
  const items = query.data?.items ?? []
  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" })
  return (
    <WidgetFrame
      widget={widget}
      editing={editing}
      title={t("kinds.opportunities")}
      href={base ? `${base}/opportunities/` : undefined}
      status={query.isPending ? "loading" : query.isError ? "error" : undefined}
      onRetry={() => void query.refetch()}
    >
      {items.length === 0 ? (
        <CardEmpty text={t("noOpportunities")} />
      ) : (
        <HScroller label={t("kinds.opportunities")}>
          {items.map((item) => (
            <li key={item.id} className="w-44 shrink-0 snap-start">
              <a
                href={`${base}/opportunities/view/?id=${encodeURIComponent(item.id)}`}
                className="focus-visible:ring-ring bg-foreground/5 flex h-full flex-col gap-1 rounded-2xl p-3 outline-none focus-visible:ring-2"
              >
                <span className="line-clamp-2 text-sm leading-tight font-medium">{item.fields.title}</span>
                {item.fields.provider ? (
                  <span className="truncate text-xs opacity-80">{item.fields.provider}</span>
                ) : null}
                {item.next_deadline ? (
                  <span className="text-xs">{t("until", { date: fmt.format(new Date(item.next_deadline)) })}</span>
                ) : null}
              </a>
            </li>
          ))}
        </HScroller>
      )}
    </WidgetFrame>
  )
}
