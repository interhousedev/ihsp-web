"use client"

import type { StepView } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import Link from "next/link"
import { useEffect, useRef, type RefObject } from "react"
import { firstOpenBlock } from "../../player/utils/block-nav"
import { edgeFade } from "./edge-fade"

type Blocks = StepView["blocks"]

/** Blocks whose content runs its own pointer handling (HTML pages, H5P, embedded frames): swipes stay off on them. */
const DYNAMIC: Record<string, true> = { html: true, h5p: true, embed: true, iframe: true }

export function isDynamicBlock(block: Blocks[number] | undefined): boolean {
  return block !== undefined && DYNAMIC[block.type] === true
}

/**
 * The furthest block the learner may open: the first block not passed yet (where the lesson resumes), any block
 * already passed or open, and the one after the open block once that block is passed (what Continue leads to).
 */
export function reachedBlock(blocks: Blocks, current: number): number {
  let frontier = Math.max(current, firstOpenBlock(blocks))
  blocks.forEach((block, index) => {
    if (block.passed) frontier = Math.max(frontier, index)
  })
  if (blocks[current]?.passed) frontier = Math.max(frontier, current + 1)
  return Math.min(frontier, blocks.length - 1)
}

export const SWIPE_MIN_PX = 60
export const SWIPE_MAX_MS = 600

/** A finished pointer gesture as a block move: a quick, clearly horizontal stroke of more than 60px. */
export function swipeIntent(dx: number, dy: number, ms: number): "next" | "previous" | null {
  if (ms > SWIPE_MAX_MS) return null
  if (Math.abs(dx) <= SWIPE_MIN_PX || Math.abs(dx) <= 2 * Math.abs(dy)) return null
  return dx < 0 ? "next" : "previous"
}

const NO_SWIPE =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], [role="textbox"], .cm-editor, .monaco-editor, iframe, video, [data-no-swipe]'

/** A start inside a control, a code editor, a slider or content that scrolls sideways belongs to that element. */
function claimedByContent(target: EventTarget | null, root: Element): boolean {
  if (!(target instanceof Element)) return true
  if (target.closest(NO_SWIPE)) return true
  for (let node: Element | null = target; node && node !== root; node = node.parentElement) {
    if (node.scrollWidth > node.clientWidth) {
      const overflow = getComputedStyle(node).overflowX
      if (overflow === "auto" || overflow === "scroll") return true
    }
  }
  return false
}

function hasSelection(): boolean {
  const selection = window.getSelection()
  return selection !== null && !selection.isCollapsed && selection.toString().trim() !== ""
}

/** Touch and pen swipes on `region` move between blocks; `onSwipe` decides whether the move is allowed. */
export function useBlockSwipe(
  region: RefObject<HTMLElement | null>,
  enabled: boolean,
  onSwipe: (direction: "next" | "previous") => void,
) {
  const handler = useRef(onSwipe)
  handler.current = onSwipe
  useEffect(() => {
    const root = region.current
    if (!root || !enabled) return
    let start: { id: number; x: number; y: number; at: number } | null = null
    const down = (event: PointerEvent) => {
      start = null
      if (event.pointerType === "mouse" || !event.isPrimary) return
      if (claimedByContent(event.target, root) || hasSelection()) return
      start = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp }
    }
    const up = (event: PointerEvent) => {
      const from = start
      start = null
      if (!from || from.id !== event.pointerId || hasSelection()) return
      const direction = swipeIntent(event.clientX - from.x, event.clientY - from.y, event.timeStamp - from.at)
      if (direction) handler.current(direction)
    }
    const cancel = () => {
      start = null
    }
    root.addEventListener("pointerdown", down)
    root.addEventListener("pointerup", up)
    root.addEventListener("pointercancel", cancel)
    return () => {
      root.removeEventListener("pointerdown", down)
      root.removeEventListener("pointerup", up)
      root.removeEventListener("pointercancel", cancel)
    }
  }, [region, enabled])
}

/**
 * One pill per block of the lesson: the current one is highlighted, reached ones open on click, the rest are locked
 * (`aria-disabled`). With `hrefFor` the pills are links (the classic course shell moves to them in place), otherwise
 * buttons calling `onSelect`.
 */
export function BlockPills({
  blocks,
  current,
  onSelect,
  hrefFor,
}: {
  blocks: Blocks
  current: number
  onSelect?: (index: number) => void
  hrefFor?: (index: number) => string
}) {
  const t = useT("skin")
  const reached = reachedBlock(blocks, current)
  const list = useRef<HTMLOListElement>(null)
  const count = blocks.length
  useEffect(() => {
    const el = list.current
    if (!el) return
    const update = () => {
      const { start, end } = edgeFade(el.scrollLeft, el.clientWidth, el.scrollWidth)
      el.dataset.fadeStart = String(start)
      el.dataset.fadeEnd = String(end)
    }
    const node = el.querySelector<HTMLElement>('[aria-current="step"]')
    if (node) el.scrollLeft = node.offsetLeft - (el.clientWidth - node.offsetWidth) / 2
    update()
    el.addEventListener("scroll", update, { passive: true })
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update)
    observer?.observe(el)
    window.addEventListener("resize", update)
    return () => {
      el.removeEventListener("scroll", update)
      observer?.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [current, count])
  if (blocks.length < 2) return null
  const total = blocks.length
  return (
    <nav className="pl-pills" aria-label={t("lesson.blocks")}>
      <ol ref={list}>
        {blocks.map((block, index) => {
          const locked = index > reached
          const label = t(locked ? "lesson.blockLocked" : "lesson.block", { number: index + 1, total })
          const state = index === current ? "current" : block.passed ? "done" : locked ? "locked" : "todo"
          const common = {
            className: "pl-pill",
            "data-state": state,
            "data-block": index,
            "aria-label": label,
            "aria-current": index === current ? ("step" as const) : undefined,
          }
          return (
            <li key={block.id}>
              {locked ? (
                <button type="button" {...common} aria-disabled="true">
                  <span aria-hidden>{index + 1}</span>
                </button>
              ) : hrefFor ? (
                <Link {...common} href={hrefFor(index)} prefetch={false}>
                  <span aria-hidden>{index + 1}</span>
                </Link>
              ) : (
                <button type="button" {...common} onClick={() => index !== current && onSelect?.(index)}>
                  <span aria-hidden>{index + 1}</span>
                </button>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
