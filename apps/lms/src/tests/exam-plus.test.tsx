/** Exam sitting rules: the author's settings panel and presets; the player's passage pane, back lock, break, results and retake, Desmos. */
import { describe, expect, it, mock, setDefaultTimeout } from "bun:test"
import type { ExamSession, LearningExamBlock } from "@ihsp/api"
import { apiUrl, server } from "@ihsp/test-utils"
import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { ExamBlock } from "../features/player/components/exam-block"
import { DESMOS_URL } from "../features/player/components/exam/desmos-panel"
import { EXAM_DEFAULT_SETTINGS, applyPreset, type ExamTitles } from "../features/step-editor/components/exam/presets"
import { ExamSettingsPanel } from "../features/step-editor/components/exam/settings-panel"
import { newExamBlock } from "../features/step-editor/utils/content-ops"
import { renderLms } from "./helpers"

setDefaultTimeout(60_000)

const STEP = "0190a000-0000-4000-8000-0000000000c2"
const BLOCK = "0190a000-0000-4000-8000-0000000000e1"
const NOW = "2026-01-14T09:00:00Z"
const LATER = "2026-01-14T09:30:00Z"

const block = (patch: Partial<LearningExamBlock> = {}): LearningExamBlock => ({
  id: BLOCK,
  type: "exam",
  title: "Mock exam",
  kind: "custom",
  directions: "",
  reference_sheet: "",
  calculator: "none",
  sections: [
    {
      id: "s1",
      title: "Reading",
      adaptive: false,
      modules: [{ id: "m1", title: "M1", time_limit_sec: 600, questions_count: 2 }],
    },
  ],
  scaling: null,
  passed: false,
  ...patch,
})

const ref = {
  section_id: "s1",
  module_id: "m1",
  section_title: "Reading",
  module_title: "M1",
  section_no: 1,
  module_no: 1,
  time_limit_sec: 600,
  questions_count: 2,
}

const inModule = (reached = 0): ExamSession => ({
  block_id: BLOCK,
  status: "in_module",
  server_now: NOW,
  modules_done: 0,
  current: {
    ...ref,
    started_at: NOW,
    deadline_at: LATER,
    reached,
    questions: [
      {
        id: "q1",
        type: "single",
        prompt: "Which word fits?",
        passage: "<p>The quiet river flows.</p>",
        points: 1,
        options: [
          { id: "a", text: "quiet" },
          { id: "b", text: "loud" },
        ],
      },
      {
        id: "q2",
        type: "single",
        prompt: "Second?",
        points: 1,
        options: [
          { id: "a", text: "x" },
          { id: "b", text: "y" },
        ],
      },
    ],
    answers: {},
  },
  next: null,
  next_is_new_section: false,
  result: null,
})

const finished = (patch: Partial<ExamSession> = {}): ExamSession => ({
  block_id: BLOCK,
  status: "finished",
  server_now: LATER,
  modules_done: 1,
  current: null,
  next: null,
  next_is_new_section: false,
  result: {
    finished_at: LATER,
    score: 1,
    max_score: 2,
    scaled_total: null,
    scaled_min: null,
    scaled_max: null,
    sections: [{ section_id: "s1", title: "Reading", score: 1, max_score: 2, scaled_score: null }],
    modules: [{ ...ref, score: 1, max_score: 2, late: false, questions: [], review: [] }],
  } as unknown as ExamSession["result"],
  ...patch,
})

const serve = (session: ExamSession) =>
  server.use(http.get(apiUrl("/v1/lms/steps/:stepId/blocks/:blockId/exam"), () => HttpResponse.json(session)))

const renderBlock = (b: LearningExamBlock) =>
  renderLms(<ExamBlock block={b} courseId="c1" stepId={STEP} mode="learn" slug={null} />)

describe("exam settings (author)", () => {
  it("shows every sitting rule for a custom exam and clamps attempts", () => {
    const onChange = mock(() => undefined)
    renderLms(<ExamSettingsPanel kind="custom" value={EXAM_DEFAULT_SETTINGS} onChange={onChange} />)
    expect(screen.getByText("Sitting rules")).toBeTruthy()
    expect((screen.getByLabelText("Allow going back") as HTMLInputElement).checked).toBe(true)
    expect(screen.getByLabelText("Shuffle questions")).toBeTruthy()
    expect(screen.getByLabelText("Shuffle answer choices")).toBeTruthy()
    fireEvent.change(screen.getByLabelText("Attempts"), { target: { value: "40" } })
    expect(onChange).toHaveBeenLastCalledWith({ ...EXAM_DEFAULT_SETTINGS, max_attempts: 10 })
    fireEvent.change(screen.getByLabelText("Break between sections, min"), { target: { value: "15" } })
    expect(onChange).toHaveBeenLastCalledWith({ ...EXAM_DEFAULT_SETTINGS, break_sec: 900 })
    fireEvent.click(screen.getByLabelText("Allow going back"))
    expect(onChange).toHaveBeenLastCalledWith({ ...EXAM_DEFAULT_SETTINGS, allow_back: false })
  })

  it("SAT preset uses Desmos and a 10-minute break", () => {
    const titles = { section: () => "S", module: () => "M" } as unknown as ExamTitles
    const sat = applyPreset(newExamBlock(), "sat", titles)
    expect(sat.calculator).toBe("desmos")
    expect(sat.break_sec).toBe(600)
    expect(sat.allow_back).toBe(true)
    expect(sat.max_attempts).toBe(1)
  })
})

describe("exam player", () => {
  it("shows the passage in its own pane and opens the Desmos panel", async () => {
    serve(inModule())
    renderBlock(block({ calculator: "desmos" }))
    const pane = await screen.findByRole("region", { name: "Passage" })
    expect(pane.textContent).toContain("The quiet river flows.")
    expect(screen.getByText("Which word fits?")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "More" }))
    const menu = screen.getByRole("menu", { name: "More" })
    expect(within(menu).queryByRole("menuitemcheckbox", { name: "Calculator" })).toBeNull()
    expect(within(menu).getByRole("menuitemcheckbox", { name: "Line reader" }).getAttribute("aria-checked")).toBe(
      "false",
    )
    expect(screen.queryByRole("complementary", { name: "Desmos graphing calculator" })).toBeNull()
    const desmos = within(menu).getByRole("menuitemcheckbox", { name: "Desmos" })
    expect(desmos.getAttribute("aria-checked")).toBe("false")
    fireEvent.click(desmos)
    const panel = screen.getByRole("complementary", { name: "Desmos graphing calculator" })
    const frame = within(panel).getByTitle("Desmos graphing calculator") as HTMLIFrameElement
    expect(frame.src).toBe(DESMOS_URL)
    expect(within(panel).getByRole("button", { name: "Minimize the calculator" })).toBeTruthy()
    expect(within(panel).getByRole("button", { name: "Close the calculator" })).toBeTruthy()
    // Escape closes the panel like the other exam overlays
    fireEvent.keyDown(document, { key: "Escape" })
    expect(screen.queryByRole("complementary", { name: "Desmos graphing calculator" })).toBeNull()
  })

  it("locks going back when the exam does not allow it", async () => {
    serve(inModule(1))
    renderBlock(block({ allow_back: false }))
    await screen.findByText("Which word fits?")
    // the server says question 2 is reached: the runner offers no way back to question 1
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull()
    expect(screen.getByText("This exam doesn't allow going back.")).toBeTruthy()
  })

  it("shows the locked message when the server rejects a change", async () => {
    serve(inModule())
    server.use(
      http.put(apiUrl("/v1/lms/steps/:stepId/blocks/:blockId/exam/answers"), () =>
        HttpResponse.json({ type: "lms/exam-question-locked", title: "locked", status: 409 }, { status: 409 }),
      ),
    )
    renderBlock(block({ allow_back: false }))
    fireEvent.click(await screen.findByRole("radio", { name: /quiet/ }))
    fireEvent.click(screen.getByRole("button", { name: "Next" }))
    expect((await screen.findByRole("alert")).textContent).toContain("going back")
  })

  it("counts the break down between sections", async () => {
    serve({ ...finished(), status: "between", result: null, next: ref, next_is_new_section: true, attempt: 1 })
    renderBlock(block({ break_sec: 600 }))
    expect((await screen.findByRole("timer")).textContent).toContain("10:00")
    expect(screen.getByRole("button", { name: "Resume now" })).toBeTruthy()
  })

  it("hides the review for score-only results and offers a retake", async () => {
    serve(finished({ attempt: 1, attempts_left: 2 }))
    let retake = ""
    server.use(
      http.post(apiUrl("/v1/lms/steps/:stepId/blocks/:blockId/exam/start"), ({ request }) => {
        retake = new URL(request.url).searchParams.get("retake") ?? ""
        return HttpResponse.json(inModule())
      }),
    )
    renderBlock(
      block({
        results: "score",
        max_attempts: 3,
        result: { score: 1, max_score: 2, completed: true } as LearningExamBlock["result"],
      }),
    )
    expect(await screen.findByText("Attempt 1 of 3")).toBeTruthy()
    expect(screen.getByText("Best result: 1 of 2")).toBeTruthy()
    expect(screen.queryByText("Review")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Retake exam (2 left)" }))
    await waitFor(() => expect(retake).toBe("true"))
  })

  it("shows no result when results are hidden", async () => {
    serve(finished({ result: null }))
    renderBlock(block({ results: "none" }))
    expect(await screen.findByText(/Results of this exam are not shown/)).toBeTruthy()
  })
})
