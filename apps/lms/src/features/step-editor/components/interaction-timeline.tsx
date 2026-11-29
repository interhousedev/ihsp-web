"use client"

import { useT } from "@ihsp/i18n"
import { type KeyboardEvent, type PointerEvent, useRef } from "react"
import { formatTime } from "../../player/utils/interactive-video"
import type { Interaction } from "../utils/content-ops"

const KIND_COLOR: Record<Interaction["kind"], string> = {
  question: "bg-info",
  note: "bg-warning",
  link: "bg-success",
}

/** Background class of a kind: the marker on the timeline and the swatch beside the interaction. */
export function kindColor(kind: Interaction["kind"]): string {
  return KIND_COLOR[kind]
}

/**
 * The timeline under the preview video: a marker per interaction, coloured by kind. Drag a marker (or focus it and
 * press the arrow keys) to move it; the playhead shows the preview's current time. The scale is the video's duration,
 * or, while it is unknown (a link), the time up to the last marker.
 */
export function InteractionTimeline({
  items,
  duration,
  current,
  onMove,
}: {
  items: Interaction[]
  /** Length of the video in seconds; 0 when the player does not report it. */
  duration: number
  /** The preview's current time, or null without a preview player. */
  current: number | null
  onMove: (id: string, atSec: number) => void
}) {
  const t = useT("stepEditor")
  const bar = useRef<HTMLDivElement>(null)
  const dragging = useRef<string | null>(null)
  const end = duration > 0 ? duration : Math.max(...items.map((item) => item.at_sec), 1) * 1.05

  function timeAt(clientX: number): number {
    const rect = bar.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return 0
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    return Math.round(ratio * end)
  }

  function down(event: PointerEvent<HTMLButtonElement>, id: string) {
    dragging.current = id
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLButtonElement>, id: string) {
    if (dragging.current !== id) return
    onMove(id, timeAt(event.clientX))
  }

  function key(event: KeyboardEvent<HTMLButtonElement>, item: Interaction) {
    const step = event.shiftKey ? 10 : 1
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") onMove(item.id, Math.max(0, item.at_sec - step))
    else if (event.key === "ArrowRight" || event.key === "ArrowUp") onMove(item.id, Math.min(end, item.at_sec + step))
    else return
    event.preventDefault()
  }

  return (
    <div className="flex flex-col gap-1">
      <div
        ref={bar}
        className="relative h-9 w-full touch-none select-none"
        role="group"
        aria-label={t("interactive.timeline")}
      >
        <div className="bg-muted absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full" aria-hidden />
        {current !== null ? (
          <span
            className="bg-foreground absolute top-1 bottom-1 w-0.5 -translate-x-1/2 rounded-full"
            style={{ left: `${Math.min(100, (current / end) * 100)}%` }}
            aria-hidden
          />
        ) : null}
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onPointerDown={(event) => down(event, item.id)}
            onPointerMove={(event) => move(event, item.id)}
            onPointerUp={() => {
              dragging.current = null
            }}
            onPointerCancel={() => {
              dragging.current = null
            }}
            onKeyDown={(event) => key(event, item)}
            aria-label={t("interactive.marker", {
              time: formatTime(item.at_sec),
              kind: t(`interactive.kinds.${item.kind}`),
            })}
            title={`${formatTime(item.at_sec)} · ${t(`interactive.kinds.${item.kind}`)}`}
            className={`${KIND_COLOR[item.kind]} ring-background focus-visible:ring-ring absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full ring-2 active:cursor-grabbing focus-visible:ring-4`}
            style={{ left: `${Math.min(100, (item.at_sec / end) * 100)}%` }}
          />
        ))}
      </div>
      <div className="text-muted-foreground flex justify-between text-xs" aria-hidden>
        <span>{formatTime(0)}</span>
        <span>{formatTime(end)}</span>
      </div>
    </div>
  )
}
