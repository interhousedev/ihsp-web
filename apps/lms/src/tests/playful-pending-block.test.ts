import { describe, expect, it } from "bun:test"
import type { StepView } from "@ihsp/api"
import { pendingBlock } from "../features/skin/lesson/playful-step-player"

const step = (blocks: unknown[]): StepView => ({ preview: false, blocks }) as unknown as StepView

describe("playful pendingBlock", () => {
  it("does not gate on an ungraded web preview code block", () => {
    expect(pendingBlock(step([{ type: "code", runtime: "web", graded: false, passed: false }]))).toBe(-1)
  })

  it("gates on a graded code block that is not passed", () => {
    expect(pendingBlock(step([{ type: "text" }, { type: "code", graded: true, passed: false }]))).toBe(1)
  })

  it("releases a graded code block once passed", () => {
    expect(pendingBlock(step([{ type: "code", graded: true, passed: true }]))).toBe(-1)
  })
})
