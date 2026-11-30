import { beforeEach, describe, expect, it } from "bun:test"
import type { AttemptResult, StepView } from "@ihsp/api"
import { screen } from "@testing-library/react"
import { AttemptResultView } from "../features/player/components/attempt-result"
import {
  emptyGuestProgress,
  parseGuestProgress,
  readGuestProgress,
  recordGuestBlock,
  saveGuestDraft,
  saveGuestTest,
  withGuestBlocks,
} from "../features/shared/guest/guest-progress"
import { renderLms } from "./helpers"

const courseId = "course-guest"
const key = `ihsp.lms.guest.v1.${courseId}`

const step = {
  step_id: "step-1",
  blocks: [
    { id: "text-1", type: "text", html: "<p>Hi</p>", passed: false },
    { id: "cards-1", type: "flashcards", cards_count: 1, due: 0, passed: false },
  ],
} as unknown as StepView

const result: AttemptResult = {
  id: "attempt-1",
  score: 1,
  max_score: 2,
  passed: false,
  submitted_at: "2026-11-29T10:00:00Z",
  review: [{ question_id: "q1", correct: false, correct_answer: { text: "4" }, explanation: "2 + 2" }],
}

beforeEach(() => window.localStorage.clear())

describe("guest progress in localStorage", () => {
  it("saves and restores blocks, completed steps, tests and drafts", () => {
    recordGuestBlock(courseId, step, "text-1")
    saveGuestTest(courseId, "test-1", { result, questions: [], answers: {} })
    saveGuestDraft(courseId, "code-1", { source: "print(1)", stdin: "" })

    const restored = parseGuestProgress(window.localStorage.getItem(key))
    expect(restored.passed["step-1"]).toEqual(["text-1"])
    // Flash cards need an account, so the text alone completes the step for a guest.
    expect(restored.completed).toEqual(["step-1"])
    expect(restored.tests["test-1"]?.result.score).toBe(1)
    expect(restored.drafts["code-1"]?.source).toBe("print(1)")
    expect(withGuestBlocks(step, restored).blocks[0]?.passed).toBe(true)
  })

  it("keeps the best test attempt", () => {
    saveGuestTest(courseId, "test-1", { result: { ...result, score: 2 }, questions: [], answers: {} })
    saveGuestTest(courseId, "test-1", { result, questions: [], answers: {} })
    expect(readGuestProgress(courseId).tests["test-1"]?.result.score).toBe(2)
  })

  it("reads corrupt or foreign records as empty", () => {
    window.localStorage.setItem(key, "{not json")
    expect(readGuestProgress(courseId)).toEqual(emptyGuestProgress())
    expect(parseGuestProgress(JSON.stringify({ v: 99, completed: ["x"] }))).toEqual(emptyGuestProgress())
    expect(parseGuestProgress(JSON.stringify([1, 2]))).toEqual(emptyGuestProgress())
    expect(parseGuestProgress(JSON.stringify({ v: 1, completed: "x", passed: { s: [1, "b"] } })).passed).toEqual({
      s: ["b"],
    })
  })

  it("reports a failed write when the storage is full and keeps going", () => {
    const store = window.localStorage
    const original = store.setItem.bind(store)
    Object.defineProperty(store, "setItem", {
      configurable: true,
      value: () => {
        throw new DOMException("full", "QuotaExceededError")
      },
    })
    try {
      expect(recordGuestBlock(courseId, step, "text-1")).toBe(false)
      // Nothing reached the storage; the open page keeps the pass in memory.
      expect(store.getItem(key)).toBeNull()
      expect(readGuestProgress(courseId).passed["step-1"]).toEqual(["text-1"])
    } finally {
      Object.defineProperty(store, "setItem", { configurable: true, value: original })
    }
  })
})

describe("AI controls for guests", () => {
  it("hides Explain my mistake on a guest's local result", async () => {
    renderLms(
      <AttemptResultView
        attemptId="attempt-1"
        stepId="step-1"
        result={result}
        local={{
          ...result,
          questions: [{ id: "q1", type: "text", prompt: "2 + 2?", points: 1 }],
          answers: { q1: { text: "5" } },
        }}
      />,
    )
    expect(await screen.findByText("2 + 2?")).toBeTruthy()
    expect(screen.queryByRole("button", { name: /explain/i })).toBeNull()
  })
})
