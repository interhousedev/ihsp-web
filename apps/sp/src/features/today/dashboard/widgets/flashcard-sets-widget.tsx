"use client"

import { useT } from "@ihsp/i18n"
import Link from "next/link"
import { useFlashcardSets } from "../../../flashcards/hooks/use-flashcards"
import { deckHref } from "../../../flashcards/utils/hrefs"
import type { Widget } from "../model"
import { CardEmpty, WidgetFrame } from "../widget-frame"
import { HScroller } from "./h-scroller"

/** The student's flash card sets in a row that scrolls sideways; a tap opens the set. */
export function FlashcardSetsWidget({ widget, editing }: { widget: Widget; editing?: boolean }) {
  const t = useT("today.dashboard")
  const query = useFlashcardSets()
  const sets = query.data ?? []
  return (
    <WidgetFrame
      widget={widget}
      editing={editing}
      title={t("kinds.flashcard_sets")}
      href="/flashcards/"
      status={query.isPending ? "loading" : query.isError ? "error" : undefined}
      onRetry={() => void query.refetch()}
    >
      {sets.length === 0 ? (
        <CardEmpty text={t("noSets")} />
      ) : (
        <HScroller label={t("kinds.flashcard_sets")}>
          {sets.map((set) => (
            <li key={set.id} className="w-40 shrink-0 snap-start">
              <Link
                href={deckHref(set.id)}
                className="focus-visible:ring-ring bg-foreground/5 flex h-full flex-col gap-1 rounded-2xl p-3 outline-none focus-visible:ring-2"
              >
                <span className="line-clamp-2 text-sm leading-tight font-medium">{set.title}</span>
                <span className="text-xs opacity-80">{t("setCards", { count: set.card_count })}</span>
                {set.due_count > 0 ? (
                  <span className="text-xs font-medium">{t("setDue", { count: set.due_count })}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </HScroller>
      )}
    </WidgetFrame>
  )
}
