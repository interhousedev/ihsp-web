"use client"

import type { StepView } from "@ihsp/api"
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react"
import { unansweredRequired } from "../utils/interactive-video"

type Block = StepView["blocks"][number]
type Report = (blockId: string, pending: number) => void

const ReportContext = createContext<Report | null>(null)

/**
 * Holds back "Next step" / "Finish" while the open interactive video still has unanswered required questions. The video
 * reports its live count (answers arrive before the step is reloaded); until it does, the step's own answers decide.
 * The server never completes such a step either (`gradable_block_ids`).
 */
export function useRequiredGate(block: Block | undefined, preview: boolean) {
  const [pending, setPending] = useState<Record<string, number>>({})
  const report = useCallback<Report>(
    (blockId, count) => setPending((all) => (all[blockId] === count ? all : { ...all, [blockId]: count })),
    [],
  )
  const blocked = useMemo(() => {
    if (preview || !block || block.type !== "interactive_video") return 0
    return pending[block.id] ?? unansweredRequired(block.interactions, block.answers ?? {})
  }, [preview, block, pending])
  const Provider = useCallback(
    ({ children }: { children: ReactNode }) => (
      <ReportContext.Provider value={report}>{children}</ReportContext.Provider>
    ),
    [report],
  )
  return { blocked, Provider }
}

/** Lets an interactive video report how many of its required questions are still unanswered. */
export function useReportRequired(): Report | null {
  return useContext(ReportContext)
}
