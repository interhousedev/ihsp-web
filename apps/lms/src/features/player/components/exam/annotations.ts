/**
 * Per-question tools of an exam attempt: the review mark, crossed-out choices and
 * highlights with notes. They live in sessionStorage, keyed by attempt, module run
 * and question, so a reload keeps them and a new attempt starts clean. A template
 * frame reports its tools through `ihsp-exam-tools` and gets them back in
 * `ihsp-exam-state.tools`; the built-in view uses the same shape.
 */

import { z } from "zod"

export type HighlightColor = "yellow" | "blue" | "pink"
export type HighlightTarget = "passage" | "prompt"

export type ExamHighlight = {
  target: HighlightTarget
  start: number
  end: number
  color: HighlightColor | null
  underline: boolean
  note: string
  quote: string
}

export type QuestionTools = {
  marked: boolean
  struck: string[]
  highlights: ExamHighlight[]
}

export const EMPTY_TOOLS: QuestionTools = { marked: false, struck: [], highlights: [] }

export const HIGHLIGHT_COLORS: readonly HighlightColor[] = ["yellow", "blue", "pink"]

const MAX_HIGHLIGHTS = 200
const MAX_NOTE = 1000
const MAX_QUOTE = 300

/** Storage prefix of one module run of one attempt. */
export function toolsBase(parts: {
  stepId: string
  blockId: string
  attempt: number
  moduleId: string
  startedAt: string
}): string {
  return `ihsp-exam:${parts.stepId}:${parts.blockId}:${parts.attempt}:${parts.moduleId}:${parts.startedAt}`
}

const HighlightSchema = z
  .object({
    target: z.enum(["passage", "prompt"]),
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
    color: z.enum(["yellow", "blue", "pink"]).nullable(),
    underline: z.boolean().catch(false),
    note: z
      .string()
      .catch("")
      .transform((note) => note.slice(0, MAX_NOTE)),
    quote: z
      .string()
      .catch("")
      .transform((quote) => quote.slice(0, MAX_QUOTE)),
  })
  .refine((item) => item.end > item.start)

const ToolsSchema = z.object({
  marked: z.boolean().catch(false),
  struck: z.array(z.unknown()).catch([]),
  highlights: z.array(z.unknown()).catch([]),
})

/** Validate untrusted tools (storage or a frame message); `null` when malformed. */
export function parseTools(value: unknown, optionIds?: readonly string[]): QuestionTools | null {
  const parsed = ToolsSchema.safeParse(value)
  if (!parsed.success) return null
  const struck = parsed.data.struck.filter(
    (id): id is string => typeof id === "string" && (!optionIds || optionIds.includes(id)),
  )
  const highlights = parsed.data.highlights.slice(0, MAX_HIGHLIGHTS).flatMap((item) => {
    const highlight = HighlightSchema.safeParse(item)
    return highlight.success ? [highlight.data] : []
  })
  return { marked: parsed.data.marked, struck: [...new Set(struck)], highlights }
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage
  } catch {
    return null
  }
}

export function loadTools(base: string, questionIds: readonly string[]): Record<string, QuestionTools> {
  const store = storage()
  const result: Record<string, QuestionTools> = {}
  if (!store) return result
  for (const id of questionIds) {
    try {
      const raw = store.getItem(`${base}:${id}`)
      const tools = raw ? parseTools(JSON.parse(raw)) : null
      if (tools) result[id] = tools
    } catch {
      // a broken entry is dropped
    }
  }
  return result
}

export function saveTools(base: string, questionId: string, tools: QuestionTools): void {
  const store = storage()
  if (!store) return
  try {
    const empty = !tools.marked && tools.struck.length === 0 && tools.highlights.length === 0
    if (empty) store.removeItem(`${base}:${questionId}`)
    else store.setItem(`${base}:${questionId}`, JSON.stringify(tools))
  } catch {
    // quota or privacy mode: the tools stay for this page only
  }
}

/** Character offset of a DOM point inside `root` (text content order). */
export function offsetOf(root: Node, node: Node, offset: number): number {
  const range = document.createRange()
  range.selectNodeContents(root)
  range.setEnd(node, offset)
  return range.toString().length
}

/** DOM range of `[start, end)` text offsets inside `root`, or null when out of bounds. */
export function toRange(root: Node, start: number, end: number): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let seen = 0
  let started = false
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0
    if (!started && start <= seen + length) {
      range.setStart(node, start - seen)
      started = true
    }
    if (started && end <= seen + length) {
      range.setEnd(node, end - seen)
      return range
    }
    seen += length
  }
  return null
}
