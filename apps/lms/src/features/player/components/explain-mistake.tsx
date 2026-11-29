"use client"

import { keys, postLmsTutorExplainMistake, type TutorConversation, type TutorLanguage } from "@ihsp/api"
import { useLocale, useT } from "@ihsp/i18n"
import { Button, Icons, Markdown } from "@ihsp/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { requestTutorOpen } from "../utils/tutor-context"

/**
 * "Explain my mistake": the step tutor explains why the learner missed this question of their own attempt; the server
 * reads the question and the correct answer and saves the explanation as a turn of the step tutor chat, so "Continue in
 * chat" opens that conversation. Shown only when the test allows answers.
 */
export function ExplainMistake({
  stepId,
  attemptId,
  questionId,
}: {
  stepId: string
  attemptId: string
  questionId: string
}) {
  const t = useT("test")
  const locale = useLocale() as TutorLanguage
  const queryClient = useQueryClient()
  const explain = useMutation<TutorConversation>({
    mutationFn: () =>
      postLmsTutorExplainMistake(stepId, { attempt_id: attemptId, question_id: questionId, language: locale }),
    onSuccess: (conversation) => queryClient.setQueryData(keys.lms.tutor(stepId), conversation),
  })
  const explanation = explain.data?.messages.findLast((message) => message.role === "tutor")?.text

  function continueInChat() {
    void queryClient.invalidateQueries({ queryKey: keys.lms.tutor(stepId) })
    requestTutorOpen(stepId)
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 self-start md:min-h-8"
        disabled={explain.isPending}
        onClick={() => explain.mutate()}
      >
        {explain.isPending ? t("explaining") : t("explainMistake")}
      </Button>
      {explanation ? (
        <div className="bg-muted flex flex-col gap-2 rounded-md p-2" role="status">
          <Markdown className="text-sm">{explanation}</Markdown>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 self-start md:min-h-8"
            onClick={continueInChat}
          >
            <Icons.sparkles aria-hidden />
            {t("continueInChat")}
          </Button>
        </div>
      ) : null}
      {explain.isError ? <p className="text-destructive">{t("explainUnavailable")}</p> : null}
    </div>
  )
}
