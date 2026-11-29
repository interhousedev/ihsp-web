import { useSyncExternalStore } from "react"

/** The page context the step tutor sends with a question (ids and the last run output only). */
export const CODE_OUTPUT_MAX = 2000

type BlockContext = { attemptId?: string; codeOutput?: string }

let blocks: Record<string, BlockContext> = {}
let openRequests: Record<string, number> = {}
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function patch(blockId: string, next: BlockContext) {
  blocks = { ...blocks, [blockId]: { ...blocks[blockId], ...next } }
  emit()
}

/** The learner's own attempt shown in a test block. */
export function setTutorAttempt(blockId: string, attemptId: string | null) {
  if ((blocks[blockId]?.attemptId ?? null) === (attemptId ?? null)) return
  patch(blockId, { attemptId: attemptId ?? undefined })
}

/** The output of the last browser run of a code block; the tail is kept, where errors usually are. */
export function setTutorCodeOutput(blockId: string, output: string) {
  const trimmed = output.length > CODE_OUTPUT_MAX ? output.slice(-CODE_OUTPUT_MAX) : output
  if (blocks[blockId]?.codeOutput === trimmed) return
  patch(blockId, { codeOutput: trimmed })
}

/** Asks the step tutor panel to open (for example "Continue in chat" after an explanation). */
export function requestTutorOpen(stepId: string) {
  openRequests = { ...openRequests, [stepId]: (openRequests[stepId] ?? 0) + 1 }
  emit()
}

export function useTutorBlockContext(blockId: string | undefined): BlockContext {
  return useSyncExternalStore(
    subscribe,
    () => (blockId ? blocks[blockId] : undefined) ?? EMPTY,
    () => EMPTY,
  )
}

export function useTutorOpenRequest(stepId: string): number {
  return useSyncExternalStore(
    subscribe,
    () => openRequests[stepId] ?? 0,
    () => 0,
  )
}

/** Tests only: forget every recorded context. */
export function resetTutorContext() {
  blocks = {}
  openRequests = {}
  emit()
}

const EMPTY: BlockContext = {}
