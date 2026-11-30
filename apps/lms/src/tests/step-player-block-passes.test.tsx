import { describe, expect, it, setDefaultTimeout } from "bun:test"
import type { StepView } from "@ihsp/api"
import { apiUrl, ids, server, stepProgress } from "@ihsp/test-utils"
import { waitFor } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { StepPlayer } from "../features/player/components/step-player"
import { renderLms } from "./helpers"

// The first render of a page in a cold test run takes several seconds.
setDefaultTimeout(60_000)

const mixed: StepView = {
  step_id: ids.courseStepTest,
  revision_id: "0000000f-0000-4000-8000-0000000000aa",
  title: "Mixed lesson",
  blocks: [
    { id: "intro", type: "text", html: "<p>Read.</p>", passed: false },
    {
      id: "quiz",
      type: "test",
      rules: { questions: 1, attempts_left: null, time_limit_sec: null, passing_score_pct: 60 },
      best: null,
      open_attempt_id: null,
      passed: false,
      points_total: 1,
      points_earned: 0,
    },
    { id: "clip", type: "video", source: "link", url: "https://youtu.be/xyz", caption: "", passed: false },
    { id: "outro", type: "text", html: "<p>Done.</p>", passed: false },
  ] as StepView["blocks"],
  completed: false,
  preview: false,
  blocks_total: 4,
  blocks_passed: 0,
  points_total: 1,
  points_earned: 0,
}

describe("step player: steps (blocks) are green only when passed", () => {
  it("marks only the open text block seen and shows no other block as passed", async () => {
    const seen: (string | null)[] = []
    server.use(
      http.get(apiUrl("/v1/lms/courses/:courseId/steps/:stepId"), () => HttpResponse.json(mixed)),
      http.post(apiUrl("/v1/lms/steps/:stepId/viewed"), ({ request }) => {
        seen.push(new URL(request.url).searchParams.get("block_id"))
        return HttpResponse.json({ ...stepProgress, step_id: ids.courseStepTest, completed: false })
      }),
    )
    renderLms(
      <StepPlayer courseId={ids.course} stepId={ids.courseStepTest} slug="derivatives-101" block={null} mode="learn" />,
      { route: `/course/${ids.course}/step/${ids.courseStepTest}/` },
    )

    await waitFor(() => expect(seen).toEqual(["intro"]))
    const squares = document.querySelectorAll("[data-passed]")
    expect(squares).toHaveLength(4)
    // Only the opened text block may be green; the test, the unopened video and the last text are not.
    expect([...squares].slice(1).map((square) => square.getAttribute("data-passed"))).toEqual([
      "false",
      "false",
      "false",
    ])
  })

  it("sends the open block whatever its type, and a test block opened is not passed", async () => {
    const seen: (string | null)[] = []
    server.use(
      http.get(apiUrl("/v1/lms/courses/:courseId/steps/:stepId"), () => HttpResponse.json(mixed)),
      http.post(apiUrl("/v1/lms/steps/:stepId/viewed"), ({ request }) => {
        seen.push(new URL(request.url).searchParams.get("block_id"))
        return HttpResponse.json({ ...stepProgress, step_id: ids.courseStepTest, completed: false })
      }),
    )
    renderLms(
      <StepPlayer courseId={ids.course} stepId={ids.courseStepTest} slug="derivatives-101" block={2} mode="learn" />,
      { route: `/course/${ids.course}/step/${ids.courseStepTest}/?block=2` },
    )

    await waitFor(() => expect(seen).toEqual(["quiz"]))
    const squares = document.querySelectorAll("[data-passed]")
    expect([...squares].map((square) => square.getAttribute("data-passed"))).toEqual([
      "false",
      "false",
      "false",
      "false",
    ])
  })
})
