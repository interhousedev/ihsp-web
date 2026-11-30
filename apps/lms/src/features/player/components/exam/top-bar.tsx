"use client"

import { useT } from "@ihsp/i18n"
import { Button, Icons, Markdown, Textarea } from "@ihsp/ui"
import { useState, type ReactNode } from "react"
import { formatClock } from "../../utils/exam-math"
import type { ExamHighlight } from "./annotations"
import { useEscapeKey } from "./use-escape-key"

/** One stored highlight of the module, listed in "Highlights & Notes". */
export type HighlightEntry = { questionId: string; number: number; index: number; highlight: ExamHighlight }

/** An entry of the "More" menu; `mobileOnly` entries repeat the top-bar buttons on narrow screens. */
export type MoreItem = { key: string; label: string; pressed?: boolean; mobileOnly?: boolean; onSelect: () => void }

type Popover = "directions" | "highlights" | "more" | null

export function ExamTopBar({
  heading,
  name,
  directions,
  remaining,
  warning,
  timerHidden,
  onToggleTimer,
  fullscreen,
  onToggleFullscreen,
  highlights,
  onGoHighlight,
  onRemoveHighlight,
  onEditNote,
  moreItems,
}: {
  /** "Section 1, Module 2": the position in the exam. */
  heading: string
  /** The section name; a second line on narrow screens, after the heading on wide ones. */
  name: string
  directions: string
  remaining: number
  warning: boolean
  timerHidden: boolean
  onToggleTimer: () => void
  fullscreen: boolean
  onToggleFullscreen: () => void
  highlights: HighlightEntry[]
  onGoHighlight: (questionId: string) => void
  onRemoveHighlight: (questionId: string, index: number) => void
  onEditNote: (questionId: string, index: number, note: string) => void
  moreItems: MoreItem[]
}) {
  const t = useT("examPlayer")
  const [open, setOpen] = useState<Popover>(null)
  useEscapeKey(() => setOpen(null), open !== null)
  const toggle = (next: Exclude<Popover, null>) => setOpen(open === next ? null : next)
  const items: MoreItem[] = [
    {
      key: "fullscreen",
      label: t(fullscreen ? "exitFullScreen" : "fullScreen"),
      mobileOnly: true,
      onSelect: onToggleFullscreen,
    },
    { key: "highlights", label: t("highlightsNotes"), mobileOnly: true, onSelect: () => setOpen("highlights") },
    ...moreItems,
  ]

  return (
    <header
      className="relative flex shrink-0 items-center justify-between gap-2 border-b border-dashed px-3 py-2"
      data-exam-top-bar
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <h1 className="text-sm leading-tight font-semibold break-words md:line-clamp-2 md:text-base md:leading-normal">
          <span className="line-clamp-2 md:inline">
            {heading}
            {name ? <span className="hidden md:inline">: </span> : null}
          </span>
          {name ? (
            <span className="text-muted-foreground line-clamp-2 text-xs font-medium md:inline md:text-base md:font-semibold md:text-foreground">
              {name}
            </span>
          ) : null}
        </h1>
        <button
          type="button"
          className="hidden w-fit items-center gap-1 text-sm font-medium underline-offset-2 hover:underline md:flex"
          aria-expanded={open === "directions"}
          onClick={() => toggle("directions")}
        >
          {t("directions")}
          <Icons.chevronUp
            aria-hidden
            className={`size-4 transition-transform ${open === "directions" ? "" : "rotate-180"}`}
          />
        </button>
      </div>

      <div className="flex shrink-0 flex-col items-center" aria-live={warning ? "assertive" : "off"}>
        {timerHidden && !warning ? (
          <Icons.clock aria-label={t("timerHidden")} role="img" className="size-6" />
        ) : (
          <span role="timer" className={`font-mono text-lg font-bold ${warning ? "text-destructive" : ""}`}>
            {formatClock(remaining)}
          </span>
        )}
        <button
          type="button"
          className="rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap hover:bg-muted"
          onClick={onToggleTimer}
        >
          {timerHidden ? t("show") : t("hide")}
        </button>
      </div>

      <div className="flex items-center justify-end gap-1 md:flex-1" role="toolbar" aria-label={t("tools")}>
        <BarButton
          label={t(fullscreen ? "exitFullScreen" : "fullScreen")}
          onClick={onToggleFullscreen}
          wide
          pressed={fullscreen}
        >
          {fullscreen ? <ShrinkIcon /> : <ExpandIcon />}
        </BarButton>
        <BarButton
          label={t("highlightsNotes")}
          onClick={() => toggle("highlights")}
          wide
          expanded={open === "highlights"}
        >
          <PenIcon />
        </BarButton>
        <BarButton label={t("more")} onClick={() => toggle("more")} expanded={open === "more"}>
          <DotsIcon />
        </BarButton>
      </div>

      {open === "directions" ? (
        <section
          role="dialog"
          aria-label={t("directions")}
          className="absolute top-full left-2 z-[60] mt-1 max-h-[70vh] w-[min(40rem,calc(100vw-1rem))] overflow-auto rounded-card border bg-background p-5 text-foreground shadow-2xl"
          data-exam-directions
        >
          <div className="font-serif text-base leading-relaxed [&_p]:mb-3">
            <Markdown>{directions || t("noDirections")}</Markdown>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              autoFocus
              className="min-h-11 rounded-full bg-foreground px-5 text-sm font-semibold text-background md:min-h-9"
              onClick={() => setOpen(null)}
            >
              {t("close")}
            </button>
          </div>
        </section>
      ) : null}

      {open === "highlights" ? (
        <section
          role="dialog"
          aria-label={t("highlightsNotes")}
          className="bg-background absolute top-full right-2 z-[60] mt-1 max-h-[70vh] w-[min(24rem,calc(100vw-1rem))] overflow-auto rounded-card border p-3 shadow-2xl"
        >
          <h2 className="mb-2 font-semibold">{t("highlightsNotes")}</h2>
          {highlights.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("noHighlights")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {highlights.map((entry) => (
                <HighlightItem
                  key={`${entry.questionId}:${entry.index}`}
                  entry={entry}
                  onGo={() => {
                    setOpen(null)
                    onGoHighlight(entry.questionId)
                  }}
                  onRemove={() => onRemoveHighlight(entry.questionId, entry.index)}
                  onEditNote={(note) => onEditNote(entry.questionId, entry.index, note)}
                />
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {open === "more" ? (
        <div
          role="menu"
          aria-label={t("more")}
          className="bg-background absolute top-full right-2 z-[60] mt-1 flex w-56 flex-col rounded-card border p-1 shadow-2xl"
        >
          <button
            type="button"
            role="menuitem"
            className="min-h-11 rounded px-3 text-left text-sm hover:bg-muted md:hidden"
            onClick={() => setOpen("directions")}
          >
            {t("directions")}
          </button>
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role={item.pressed === undefined ? "menuitem" : "menuitemcheckbox"}
              aria-checked={item.pressed}
              className={`flex min-h-11 items-center justify-between rounded px-3 text-left text-sm hover:bg-muted md:min-h-9 ${item.mobileOnly ? "md:hidden" : ""}`}
              onClick={() => {
                if (item.key !== "highlights") setOpen(null)
                item.onSelect()
              }}
            >
              {item.label}
              {item.pressed ? <Icons.check aria-hidden className="size-4" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </header>
  )
}

const MARK: Record<string, string> = { yellow: "bg-warning-muted", blue: "bg-info-muted", pink: "bg-destructive-muted" }

/** One highlight in "Highlights & Notes": go to its question, edit its note or remove it. */
function HighlightItem({
  entry,
  onGo,
  onRemove,
  onEditNote,
}: {
  entry: HighlightEntry
  onGo: () => void
  onRemove: () => void
  onEditNote: (note: string) => void
}) {
  const t = useT("examPlayer")
  const [draft, setDraft] = useState<string | null>(null)
  const { highlight } = entry
  return (
    <li className="flex flex-col gap-2 rounded border p-2">
      <div className="flex items-start gap-1">
        <button type="button" className="min-w-0 flex-1 text-left text-sm" onClick={onGo}>
          <span className="block text-xs font-semibold">{t("questionShort", { number: entry.number })}</span>
          <q
            className={`italic text-foreground ${highlight.color ? MARK[highlight.color] : ""} ${highlight.underline ? "underline" : ""}`}
          >
            {highlight.quote}
          </q>
          {highlight.note && draft === null ? <span className="mt-1 block">{highlight.note}</span> : null}
        </button>
        <button
          type="button"
          className="text-muted-foreground flex size-9 items-center justify-center rounded hover:bg-muted"
          aria-label={t(highlight.note ? "editNote" : "addNote")}
          onClick={() => setDraft(highlight.note)}
        >
          <Icons.edit aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          className="text-muted-foreground flex size-9 items-center justify-center rounded hover:bg-muted"
          aria-label={t("removeHighlight")}
          onClick={onRemove}
        >
          <Icons.trash aria-hidden className="size-4" />
        </button>
      </div>
      {draft !== null ? (
        <div className="flex flex-col gap-2">
          <Textarea
            aria-label={t("note")}
            value={draft}
            maxLength={1000}
            onChange={(e) => setDraft(e.target.value)}
            autoFocus
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                onEditNote(draft)
                setDraft(null)
              }}
            >
              {t("saveNote")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  )
}

function BarButton({
  label,
  onClick,
  wide = false,
  pressed,
  expanded,
  children,
}: {
  label: string
  onClick: () => void
  /** Hidden on narrow screens, where the "More" menu repeats it. */
  wide?: boolean
  pressed?: boolean
  expanded?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      className={`min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded px-2 text-xs hover:bg-muted md:min-h-9 ${wide ? "hidden md:flex" : "flex"}`}
    >
      <span aria-hidden className="size-5">
        {children}
      </span>
      <span className="hidden whitespace-nowrap md:inline">{label}</span>
    </button>
  )
}

const svg = {
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const

function ExpandIcon() {
  return (
    <svg {...svg}>
      <path d="M3 7.5V3h4.5M12.5 3H17v4.5M17 12.5V17h-4.5M7.5 17H3v-4.5" />
    </svg>
  )
}

function ShrinkIcon() {
  return (
    <svg {...svg}>
      <path d="M7.5 3v4.5H3M17 7.5h-4.5V3M12.5 17v-4.5H17M3 12.5h4.5V17" />
    </svg>
  )
}

function PenIcon() {
  return (
    <svg {...svg}>
      <path d="M12.8 3.6l3.6 3.6-8.6 8.6H4.2v-3.6z" />
      <path d="M3 18h14" />
    </svg>
  )
}

function DotsIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor">
      <circle cx="4.5" cy="10" r="1.6" />
      <circle cx="10" cy="10" r="1.6" />
      <circle cx="15.5" cy="10" r="1.6" />
    </svg>
  )
}
