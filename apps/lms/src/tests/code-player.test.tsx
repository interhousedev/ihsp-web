import { describe, expect, it, mock, setDefaultTimeout } from "bun:test"
import type { LearningCodeBlock, LearningCodeDraft, LearningGrade, LearningGradeBody } from "@ihsp/api"
import { apiUrl, server } from "@ihsp/test-utils"
import { fireEvent, screen, waitFor } from "@testing-library/react"
import { http, HttpResponse } from "msw"
import { readBody, renderLms } from "./helpers"

setDefaultTimeout(60_000)

const idle = { phase: "idle", stdout: "", stderr: "", truncated: false, result: null }
mock.module("../features/player/code/use-code-runner", () => ({
  useCodeRunner: () => ({
    state: idle,
    status: "idle",
    output: { stdout: "", stderr: "" },
    run: async () => ({
      error: null,
      timedOut: false,
      stopped: false,
      missingRuntime: false,
      truncated: false,
      tests: [],
    }),
    stop: () => {},
    reset: () => {},
    compileWasm: async () => new Uint8Array([0, 97, 115, 109]),
    pilot: false,
    frame: null,
  }),
}))

// Dynamic import on purpose: static imports are hoisted above `mock.module`, which must patch the runner first.
const { CodeBlock } = await import("../features/player/components/code-block")

function block(extra: Partial<LearningCodeBlock> = {}): LearningCodeBlock {
  return {
    id: "cb",
    type: "code",
    runtime: "c",
    instructions: "",
    starter: "int main(void) { return 0; }",
    stdin_sample: "sample",
    tests: [{ id: "t1", name: "visible", hidden: false, code: "", stdin: "1", expected_stdout: "1" }],
    time_limit_ms: 3000,
    memory_mb: 128,
    grading: "isolated",
    validate_format: null,
    json_schema: null,
    web_files: null,
    graded: true,
    passed: false,
    ...extra,
  }
}

const draftUrl = apiUrl("/v1/lms/learning/steps/:stepId/blocks/:blockId/draft")
const gradeUrl = apiUrl("/v1/lms/learning/steps/:stepId/blocks/:blockId/grade")

function renderBlock(value: LearningCodeBlock) {
  return renderLms(<CodeBlock block={value} courseId="c1" stepId="s1" mode="learn" slug="course" />)
}

describe("code player", () => {
  it("restores the draft and autosaves edits after a debounce", async () => {
    const saved: LearningCodeDraft[] = []
    server.use(
      http.get(draftUrl, () => HttpResponse.json({ source: "name: restored", stdin: "" })),
      http.put(draftUrl, async ({ request }) => {
        const body = await readBody<LearningCodeDraft>(request)
        saved.push(body)
        return HttpResponse.json(body)
      }),
    )
    renderBlock(block({ runtime: "validate", validate_format: "yaml", grading: "browser", tests: [] }))
    const source = (await screen.findByLabelText("Your code")) as HTMLTextAreaElement
    await waitFor(() => expect(source.value).toBe("name: restored"))
    expect(saved).toHaveLength(0)
    fireEvent.change(source, { target: { value: "name: edited" } })
    expect(saved).toHaveLength(0)
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0]).toMatchObject({ source: "name: edited" })
  })

  it("submits a compiled c program to the grade endpoint and hides hidden test output", async () => {
    const bodies: LearningGradeBody[] = []
    const graded: LearningGrade = {
      passed: 1,
      total: 2,
      score: 50,
      results: [
        { test_id: "t1", passed: true, hidden: false, stdout: "1" },
        { test_id: "h1", passed: false, hidden: true, stdout: "TOP-SECRET-OUTPUT", error: "SECRET-ERROR" },
      ],
    }
    server.use(
      http.get(draftUrl, () => HttpResponse.json({ source: "", stdin: "5" })),
      http.post(gradeUrl, async ({ request }) => {
        bodies.push(await readBody<LearningGradeBody>(request))
        return HttpResponse.json(graded)
      }),
    )
    const { user } = renderBlock(block())
    const stdin = (await screen.findByLabelText("Input (stdin)")) as HTMLTextAreaElement
    await waitFor(() => expect(stdin.value).toBe("5"))
    await user.click(screen.getByRole("button", { name: "Submit" }))
    await screen.findByText("1 of 2 tests passed")
    expect(bodies).toEqual([{ source: null, wasm_b64: "AGFzbQ==", stdin: "5" }])
    await user.click(screen.getByRole("tab", { name: /Tests/ }))
    const hidden = await screen.findByText("Hidden test 2")
    expect(hidden.closest("li")?.getAttribute("data-status")).toBe("failed")
    expect(screen.queryByText(/TOP-SECRET-OUTPUT/)).toBeNull()
    expect(screen.queryByText(/SECRET-ERROR/)).toBeNull()
  })

  it("explains a 429 from the grade endpoint", async () => {
    server.use(
      http.get(draftUrl, () => HttpResponse.json({ source: "", stdin: "" })),
      http.post(gradeUrl, () => HttpResponse.json({ type: "x", title: "Too many", status: 429 }, { status: 429 })),
    )
    const { user } = renderBlock(block({ runtime: "python" }))
    await user.click(await screen.findByRole("button", { name: "Submit" }))
    await screen.findByText("Too many submissions. Wait a minute and try again.")
  })
})
