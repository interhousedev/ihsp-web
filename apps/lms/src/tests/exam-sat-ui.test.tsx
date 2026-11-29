import { describe, expect, it, setDefaultTimeout } from "bun:test"
import type { ExamSession, LearningExamBlock } from "@ihsp/api"
import { apiUrl, server } from "@ihsp/test-utils"
import { fireEvent, screen, within } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { ExamBlock } from "../features/player/components/exam-block"
import { renderLms } from "./helpers"

setDefaultTimeout(60_000)

const STEP = "0190a000-0000-4000-8000-0000000000c3"
const BLOCK = "0190a000-0000-4000-8000-0000000000e2"
const NOW = "2026-01-14T09:00:00Z"
const LATER = "2026-01-14T09:30:00Z"

const block = (patch: Partial<LearningExamBlock> = {}): LearningExamBlock => ({
  id: BLOCK,
  type: "exam",
  title: "Mock exam",
  kind: "custom",
  directions: "Read each passage carefully.",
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

const inModule = (): ExamSession => ({
  block_id: BLOCK,
  status: "in_module",
  server_now: NOW,
  modules_done: 0,
  attempt: 1,
  current: {
    section_id: "s1",
    module_id: "m1",
    section_title: "Reading",
    module_title: "M1",
    section_no: 1,
    module_no: 1,
    time_limit_sec: 600,
    questions_count: 2,
    started_at: NOW,
    deadline_at: LATER,
    reached: 0,
    questions: [
      {
        id: "q1",
        type: "single",
        prompt: "Which word fits?",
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

const open = async (patch: Partial<LearningExamBlock> = {}) => {
  window.sessionStorage.clear()
  server.use(http.get(apiUrl("/v1/lms/steps/:stepId/blocks/:blockId/exam"), () => HttpResponse.json(inModule())))
  renderLms(<ExamBlock block={block(patch)} courseId="c1" stepId={STEP} mode="learn" slug={null} />)
  await screen.findByText("Which word fits?")
}

describe("SAT-style exam runner", () => {
  it("hides and shows the timer", async () => {
    await open()
    expect(screen.getByRole("timer").textContent).toMatch(/\d+:\d\d/)
    fireEvent.click(screen.getByRole("button", { name: "Hide" }))
    expect(screen.queryByRole("timer")).toBeNull()
    expect(screen.getByLabelText("Timer hidden")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Show" }))
    expect(screen.getByRole("timer")).toBeTruthy()
  })

  it("opens and closes the directions popover", async () => {
    await open()
    const toggle = screen.getByRole("button", { name: "Directions" })
    expect(toggle.getAttribute("aria-expanded")).toBe("false")
    fireEvent.click(toggle)
    const dialog = screen.getByRole("dialog", { name: "Directions" })
    expect(dialog.textContent).toContain("Read each passage carefully.")
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }))
    expect(screen.queryByRole("dialog", { name: "Directions" })).toBeNull()
    // Escape closes it too, also when pressed inside a template iframe (replayed on the document)
    fireEvent.click(toggle)
    expect(screen.getByRole("dialog", { name: "Directions" })).toBeTruthy()
    fireEvent.keyDown(document, { key: "Escape" })
    expect(screen.queryByRole("dialog", { name: "Directions" })).toBeNull()
  })

  it("moves with Next and Back when going back is allowed", async () => {
    await open()
    const back = screen.getByRole("button", { name: "Back" }) as HTMLButtonElement
    expect(back.disabled).toBe(true)
    expect(screen.getByRole("button", { name: /Question 1 of 2/ })).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Next" }))
    expect(await screen.findByText("Second?")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(await screen.findByText("Which word fits?")).toBeTruthy()
  })

  it("has no Back button without going back, and the last Next opens the review page", async () => {
    await open({ allow_back: false })
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Next" }))
    expect(await screen.findByText("Second?")).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Next" }))
    expect((await screen.findAllByRole("button", { name: /Check your work/ })).length).toBeGreaterThan(0)
    expect(screen.queryByText("Second?")).toBeNull()
    expect(screen.getAllByRole("button", { name: "Submit module" }).length).toBeGreaterThan(0)
  })

  it("crosses out a choice of a built-in question and undoes it", async () => {
    await open()
    expect(screen.getByRole("button", { name: "Mark for review" }).getAttribute("aria-pressed")).toBe("false")
    const eliminator = screen.getByRole("button", { name: "Answer eliminator" })
    fireEvent.click(eliminator)
    expect(eliminator.getAttribute("aria-pressed")).toBe("true")
    fireEvent.click(screen.getByRole("button", { name: "Cross out choice A" }))
    const restore = screen.getByRole("button", { name: "Restore choice A" })
    expect(restore.textContent).toBe("Undo")
    expect(screen.getByText("quiet").className).toContain("line-through")
    fireEvent.click(restore)
    expect(screen.getByRole("button", { name: "Cross out choice A" })).toBeTruthy()
    expect(screen.getByText("quiet").className).not.toContain("line-through")
  })

  it("highlights a selection through the popover: colour, note, delete", async () => {
    await open()
    const prompt = screen.getByText("Which word fits?")
    const text = prompt.firstChild as Text
    const range = document.createRange()
    range.setStart(text, 0)
    range.setEnd(text, 5)
    const selection = window.getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)
    fireEvent.mouseUp(prompt)

    // selecting opens the popover and stores nothing yet
    const popover = screen.getByRole("dialog", { name: "Highlight" })
    expect(window.sessionStorage.length).toBe(0)
    expect((within(popover).getByRole("button", { name: "Remove highlight" }) as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(within(popover).getByRole("button", { name: "Blue highlight" }))
    expect(within(popover).getByRole("button", { name: "Blue highlight" }).getAttribute("aria-pressed")).toBe("true")
    expect(within(popover).getByRole("button", { name: "Yellow highlight" }).getAttribute("aria-pressed")).toBe("false")

    fireEvent.click(within(popover).getByRole("button", { name: "Add note" }))
    fireEvent.change(within(popover).getByRole("textbox", { name: "Note" }), { target: { value: "key word" } })
    fireEvent.click(within(popover).getByRole("button", { name: "Save note" }))
    expect(within(popover).getByText("key word")).toBeTruthy()
    const stored = JSON.parse(window.sessionStorage.getItem(window.sessionStorage.key(0)!)!)
    expect(stored.highlights).toEqual([
      { target: "prompt", start: 0, end: 5, color: "blue", underline: false, note: "key word", quote: "Which" },
    ])

    // the Highlights & Notes panel lists it with its note
    fireEvent.click(screen.getByRole("button", { name: "Highlights & Notes" }))
    const panel = screen.getByRole("dialog", { name: "Highlights & Notes" })
    expect(panel.textContent).toContain("Which")
    expect(panel.textContent).toContain("key word")

    fireEvent.click(within(popover).getByRole("button", { name: "Remove highlight" }))
    expect(screen.queryByRole("dialog", { name: "Highlight" })).toBeNull()
    expect(window.sessionStorage.length).toBe(0)
    expect(screen.getByRole("dialog", { name: "Highlights & Notes" }).textContent).toContain("No highlights yet.")
  })
})
