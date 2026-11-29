import { beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test"
import {
  apiUrl,
  ids,
  lmsTutorExplainRequests,
  lmsTutorRequests,
  resetLmsWidgetsState,
  server,
  stepViewTest,
} from "@ihsp/test-utils"
import { act, screen, waitFor, within } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { StepPlayer } from "../features/player/components/step-player"
import { TutorPanel } from "../features/player/components/tutor-panel"
import { CODE_OUTPUT_MAX, resetTutorContext, setTutorCodeOutput } from "../features/player/utils/tutor-context"
import { renderLms } from "./helpers"

// The first render of a page in a cold test run takes several seconds.
setDefaultTimeout(60_000)

const courseId = ids.course
const slug = "derivatives-101"
const stepId = ids.courseStepTest

/** The test step with the learner's last attempt on screen (q3 was missed). */
function useLastAttempt() {
  server.use(
    http.get(apiUrl("/v1/lms/courses/:courseId/steps/:stepId"), () =>
      HttpResponse.json({
        ...stepViewTest,
        blocks: stepViewTest.blocks.map((block) =>
          block.type === "test" ? { ...block, last_attempt_id: ids.attempt } : block,
        ),
      }),
    ),
  )
}

function renderTestStep() {
  return renderLms(<StepPlayer courseId={courseId} stepId={stepId} slug={slug} block={null} mode="learn" />, {
    route: `/course/${courseId}/step/${stepId}/`,
  })
}

beforeEach(() => {
  resetLmsWidgetsState()
  resetTutorContext()
})

describe("explain my mistake → continue in chat", () => {
  it("explains through the step tutor and opens that conversation", async () => {
    useLastAttempt()
    const { user } = renderTestStep()

    await user.click(await screen.findByRole("button", { name: "Explain my mistake" }))
    expect(await screen.findByText("You mixed up the order of operations.")).toBeInTheDocument()
    expect(lmsTutorExplainRequests()).toEqual([{ attempt_id: ids.attempt, question_id: "q3", language: "en" }])

    await user.click(screen.getByRole("button", { name: "Continue in chat" }))
    const panel = await screen.findByRole("dialog")
    expect(await within(panel).findByText("You mixed up the order of operations.")).toBeInTheDocument()
  })
})

describe("tutor page context", () => {
  it("sends the focused block and the attempt shown in a test block", async () => {
    useLastAttempt()
    const { user } = renderTestStep()
    await screen.findByRole("button", { name: "Explain my mistake" })

    await user.click(await screen.findByRole("button", { name: "Ask the tutor" }))
    const panel = await screen.findByRole("dialog")
    await user.type(within(panel).getByRole("textbox"), "Why is q3 wrong?")
    await user.click(within(panel).getByRole("button", { name: "Send" }))

    await waitFor(() => expect(lmsTutorRequests()).toHaveLength(1))
    expect(lmsTutorRequests()[0]).toEqual({
      message: "Why is q3 wrong?",
      language: "en",
      block_id: "b2",
      attempt_id: ids.attempt,
      code_output: null,
    })
  })

  it("sends the tail of the last code run, at most 2000 characters", async () => {
    const { user } = renderLms(<TutorPanel stepId="s1" blockId="code-1" />)
    act(() => setTutorCodeOutput("code-1", `${"x".repeat(500)}${"y".repeat(CODE_OUTPUT_MAX)}`))

    await user.click(await screen.findByRole("button", { name: "Ask the tutor" }))
    const panel = await screen.findByRole("dialog")
    await user.type(within(panel).getByRole("textbox"), "Why does it fail?")
    await user.click(within(panel).getByRole("button", { name: "Send" }))

    await waitFor(() => expect(lmsTutorRequests()).toHaveLength(1))
    const sent = lmsTutorRequests()[0]
    expect(sent?.block_id).toBe("code-1")
    expect(sent?.attempt_id).toBeNull()
    expect(sent?.code_output).toBe("y".repeat(CODE_OUTPUT_MAX))
  })
})
