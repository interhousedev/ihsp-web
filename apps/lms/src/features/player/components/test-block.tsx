"use client"

import {
  isApiError,
  keys,
  postLmsStepBlockAttempts,
  postPublicLmsTestAttempt,
  postPublicLmsTestCheck,
  type Answer,
  type AttemptResult,
  type AttemptView,
  type StepView,
} from "@ihsp/api"
import { useErrorMessage, useFormatters, useT } from "@ihsp/i18n"
import { Alert, AlertDescription, Badge, Card, CardContent, LoadingButton } from "@ihsp/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useCallback, useEffect, useState } from "react"
import { recordGuestBlock, saveGuestTest, useGuestProgress } from "../../shared/guest/guest-progress"
import { secondsToMinutes } from "../../shared/utils/time"
import { formatPoints } from "../../shared/utils/course-progress"
import { refreshProgress } from "../utils/fresh"
import { setTutorAttempt } from "../utils/tutor-context"
import { AttemptResultView } from "./attempt-result"
import { AttemptRunner } from "./attempt-runner"

type TestBlockData = Extract<StepView["blocks"][number], { type: "test" }>

type Finished = { result: AttemptResult; questions: AttemptView["questions"]; answers: Record<string, Answer> }

/** `params.available_at` of a refused start: the pause between attempts is not over (UF-LMS-04, 2b). */
function availableAt(error: unknown): string | null {
  if (!isApiError(error)) return null
  const value = error.params.available_at
  return typeof value === "string" ? value : null
}

/**
 * A test block of a step: the rules, Start or Continue, the open attempt and the result. Preview attempts (staff with
 * `view_drafts`) are started with `preview=true` and never count.
 */
export function TestBlock({
  courseId,
  stepId,
  block,
  preview,
  slug,
  guestStep = null,
}: {
  courseId: string
  stepId: string
  block: TestBlockData
  preview: boolean
  /** The course address, to refresh the course page progress after a submit. */
  slug: string | null
  /** Set for a guest: attempts go to the public endpoints and the results are kept in this browser. */
  guestStep?: StepView | null
}) {
  const t = useT("test")
  const tGuest = useT("guestPlay")
  const errorMessage = useErrorMessage()
  const format = useFormatters()
  const queryClient = useQueryClient()
  const [attempt, setAttempt] = useState<AttemptView | null>(null)
  const [finished, setFinished] = useState<Finished | null>(null)
  const [notSaved, setNotSaved] = useState(false)
  const { rules, best } = block
  const guest = guestStep !== null
  const kept = useGuestProgress(courseId).tests[block.id]
  // The step view is cached by the browser for a minute, so the new `attempts_left` and `best` are read past the cache.
  const refresh = useCallback(() => {
    if (preview) void queryClient.invalidateQueries({ queryKey: keys.lms.preview(courseId, stepId) })
    else void refreshProgress(queryClient, { courseId, stepId, slug })
  }, [courseId, preview, queryClient, slug, stepId])

  const start = useMutation<AttemptView, unknown, void>({
    mutationFn: () =>
      guest
        ? postPublicLmsTestAttempt(courseId, stepId, block.id)
        : postLmsStepBlockAttempts(stepId, block.id, preview ? { preview: true } : undefined),
    onSuccess: (view) => {
      setFinished(null)
      setAttempt(view)
    },
    // `lms/no-attempts-left` and the pause between attempts mean the rules on screen are out of date.
    onError: () => {
      if (!guest) refresh()
    },
  })

  const check = useCallback(
    (answers: Record<string, Answer>) => {
      if (!attempt) return Promise.reject(new Error("no attempt"))
      return postPublicLmsTestCheck(courseId, stepId, block.id, { attempt_id: attempt.id, answers })
    },
    [attempt, block.id, courseId, stepId],
  )

  const submitted = useCallback(
    (result: AttemptResult, answers: Record<string, Answer>) => {
      setFinished({ result, questions: attempt?.questions ?? [], answers })
      setAttempt(null)
      if (!guestStep) return refresh()
      let saved = saveGuestTest(courseId, block.id, { result, questions: attempt?.questions ?? [], answers })
      if (result.passed) saved = recordGuestBlock(courseId, guestStep, block.id) && saved
      setNotSaved(!saved)
    },
    [attempt, block.id, courseId, guestStep, refresh],
  )

  /** `lms/attempt-closed`: the server already submitted this attempt (time ran out); show the rules again. */
  const closed = useCallback(() => {
    setAttempt(null)
    refresh()
  }, [refresh])

  // The attempt on screen (open, just submitted or the last one) is the tutor's page context for this block.
  const shownAttemptId =
    attempt?.id ?? finished?.result.id ?? (!preview && best ? (block.last_attempt_id ?? null) : null)
  useEffect(() => {
    if (!preview && !guest) setTutorAttempt(block.id, shownAttemptId)
  }, [block.id, guest, preview, shownAttemptId])

  const noAttemptsLeft = rules.attempts_left === 0 && !preview && !guest && block.open_attempt_id === null
  const pauseUntil = start.isError ? availableAt(start.error) : null
  const rateLimited = start.isError && isApiError(start.error) && start.error.status === 429
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold">{t("title")}</h3>
          {preview ? <Badge variant="secondary">{t("previewAttempt")}</Badge> : null}
        </div>

        {attempt ? (
          <AttemptRunner
            key={attempt.id}
            attempt={attempt}
            onSubmitted={submitted}
            onClosed={closed}
            check={guest ? check : undefined}
          />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-5">
              <div>
                <dt className="text-muted-foreground text-xs">{t("rules.questions")}</dt>
                <dd className="font-medium">{rules.questions}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{t("rules.points")}</dt>
                <dd className="font-medium">{formatPoints(block.points_total, format.locale)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{t("rules.attemptsLeft")}</dt>
                <dd className="font-medium">
                  {rules.attempts_left === null ? t("rules.unlimited") : rules.attempts_left}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{t("rules.timeLimit")}</dt>
                <dd className="font-medium">
                  {rules.time_limit_sec === null
                    ? t("rules.noLimit")
                    : t("rules.minutes", { count: secondsToMinutes(rules.time_limit_sec) ?? 0 })}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{t("rules.passing")}</dt>
                <dd className="font-medium">{rules.passing_score_pct}%</dd>
              </div>
            </dl>

            {best ? (
              <p className="text-sm" data-testid="best-result">
                {t("best", { score: best.score, max: best.max_score })}{" "}
                <Badge variant={best.passed ? "default" : "destructive"}>
                  {best.passed ? t("passed") : t("failed")}
                </Badge>
              </p>
            ) : null}

            {finished ? (
              <AttemptResultView
                attemptId={finished.result.id}
                stepId={stepId}
                result={finished.result}
                local={
                  guest ? { ...finished.result, questions: finished.questions, answers: finished.answers } : undefined
                }
              />
            ) : guest && kept ? (
              <AttemptResultView
                attemptId={kept.result.id}
                stepId={stepId}
                result={kept.result}
                local={{ ...kept.result, questions: kept.questions, answers: kept.answers }}
              />
            ) : !preview && !guest && best && block.last_attempt_id ? (
              <AttemptResultView attemptId={block.last_attempt_id} stepId={stepId} result={best} />
            ) : null}

            {notSaved ? (
              <Alert>
                <AlertDescription>{tGuest("notSaved")}</AlertDescription>
              </Alert>
            ) : null}

            {start.isError ? (
              <Alert variant={pauseUntil || rateLimited ? "default" : "destructive"}>
                <AlertDescription>
                  {rateLimited
                    ? tGuest("rateLimited")
                    : pauseUntil
                      ? t("pause", { time: format.dateTime(pauseUntil) })
                      : errorMessage(start.error)}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <LoadingButton
                onClick={() => start.mutate()}
                disabled={noAttemptsLeft}
                loading={start.isPending}
                className="min-h-11 md:min-h-8"
              >
                {block.open_attempt_id && !guest ? t("continue") : finished || best ? t("again") : t("start")}
              </LoadingButton>
              {noAttemptsLeft ? <span className="text-muted-foreground text-sm">{t("noAttemptsLeft")}</span> : null}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
