"use client"

import { keys, postLmsStepViewed, type StepView } from "@ihsp/api"
import { useErrorMessage } from "@ihsp/i18n"
import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"
import { toast } from "sonner"
import { refreshProgress } from "../utils/fresh"

type Block = StepView["blocks"][number]

/**
 * Tells the server the student opened the step (a step without tests is completed by this, LMS-19) and which block
 * (step of the strip) is open, whatever its type, then refreshes the progress. The seen mark passes a text or video
 * block (its square turns green); other blocks are passed by their own work. Runs once per step and block. A failure is
 * shown as an error toast: the step stays unmarked until it is opened again.
 */
export function useMarkViewed({
  courseId,
  stepId,
  slug,
  step,
  block,
  enabled,
}: {
  courseId: string
  stepId: string
  slug: string | null
  step: StepView | undefined
  block: Block | undefined
  enabled: boolean
}) {
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const done = useRef<Set<string>>(new Set())
  const blockId = block?.id
  const passes = block !== undefined && (block.type === "text" || block.type === "video")
  const needed = enabled && step !== undefined && blockId !== undefined

  useEffect(() => {
    if (!needed || blockId === undefined) return
    const key = `${stepId}:${blockId}`
    if (done.current.has(key)) return
    done.current.add(key)
    postLmsStepViewed(stepId, blockId).then(
      (progress) => {
        queryClient.setQueryData<StepView>(keys.lms.step(courseId, stepId), (current) =>
          current
            ? {
                ...current,
                completed: progress.completed,
                blocks: passes
                  ? current.blocks.map((item) => (item.id === blockId ? { ...item, passed: true } : item))
                  : current.blocks,
              }
            : current,
        )
        void refreshProgress(queryClient, { courseId, stepId, slug })
      },
      (error: unknown) => toast.error(errorMessage(error)),
    )
  }, [needed, stepId, blockId, passes, courseId, slug, queryClient, errorMessage])
}
