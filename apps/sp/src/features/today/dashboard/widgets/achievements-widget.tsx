"use client"

import { getSpMyAchievementsQuery } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { useQuery } from "@tanstack/react-query"
import type { Widget } from "../model"
import { CardEmpty, WidgetFrame } from "../widget-frame"

const STAT_KEYS = ["courses_enrolled", "courses_completed", "badges", "certificates"] as const

/** Counts of courses, badges and certificates, and the latest badges at the larger sizes. */
export function AchievementsWidget({ widget, editing }: { widget: Widget; editing?: boolean }) {
  const t = useT("today.dashboard")
  const tStats = useT("profile.achievements")
  const query = useQuery(getSpMyAchievementsQuery())
  const data = query.data
  const small = widget.size === "2x1"
  const empty = data && data.courses.length + data.badges.length + data.certificates.length === 0
  const badges = (data?.badges ?? []).slice(0, widget.size === "4x2" ? 8 : 4)
  return (
    <WidgetFrame
      widget={widget}
      editing={editing}
      title={t("kinds.achievements")}
      href="/profile/"
      status={query.isPending ? "loading" : query.isError ? "error" : undefined}
      onRetry={() => void query.refetch()}
    >
      {!data || empty ? (
        <CardEmpty text={t("noAchievements")} />
      ) : (
        <div className="flex flex-col gap-3">
          <dl className="grid grid-cols-4 gap-2">
            {STAT_KEYS.map((key) => (
              <div key={key} className="flex flex-col">
                <dd className="text-xl leading-tight font-semibold tabular-nums">{data.stats[key]}</dd>
                <dt className="text-xs opacity-80">{tStats(`stats.${key}`)}</dt>
              </div>
            ))}
          </dl>
          {!small && badges.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {badges.map((badge) => (
                <li key={badge.id} title={badge.title}>
                  {badge.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={badge.image_url} alt={badge.title} className="size-10 object-contain" />
                  ) : (
                    <span className="bg-foreground/5 flex size-10 items-center justify-center rounded-full text-xs">
                      {badge.title.slice(0, 2)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </WidgetFrame>
  )
}
