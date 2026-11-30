import { describe, expect, it, mock, setDefaultTimeout } from "bun:test"
import { fireEvent, screen } from "@testing-library/react"
import { useState } from "react"
import type { UserEvent } from "@testing-library/user-event"
import type { CodeBlock } from "@ihsp/api"
import { newCodeBlock } from "../features/step-editor/utils/content-ops"
import { renderLms } from "./helpers"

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
    compileWasm: async () => new Uint8Array(),
    pilot: false,
    frame: null,
  }),
}))

// Dynamic import on purpose: static imports are hoisted above `mock.module`, which must patch the runner first.
const { CodeBlockEditor } = await import("../features/step-editor/components/code-block-editor")

function Editor() {
  const [block, setBlock] = useState<CodeBlock>(newCodeBlock())
  return (
    <>
      <CodeBlockEditor block={block} onChange={setBlock} />
      <output data-testid="block">{JSON.stringify(block)}</output>
    </>
  )
}

const current = () => JSON.parse(screen.getByTestId("block").textContent ?? "{}") as CodeBlock

async function pickRuntime(user: UserEvent, name: string) {
  await user.click(screen.getByRole("combobox", { name: "Runtime" }))
  await user.click(await screen.findByRole("option", { name: new RegExp(`^${name}(\\s*pilot)?$`) }))
}

describe("code block editor", () => {
  it("resets isolated grading when the runtime cannot be graded on the server", async () => {
    const { user } = renderLms(<Editor />)

    await pickRuntime(user, "C\\+\\+")
    expect(current().runtime).toBe("cpp")
    await user.click(screen.getByRole("radio", { name: /on the server/i }))
    expect(current().grading).toBe("isolated")

    await pickRuntime(user, "R")
    expect(current().runtime).toBe("r")
    expect(current().grading).toBe("browser")
    expect(screen.getByRole("radio", { name: /on the server/i }).getAttribute("aria-disabled")).toBe("true")
  })

  it("saves the new fields: limits, stdin sample and test stdin, expected output and hidden flag", async () => {
    const { user } = renderLms(<Editor />)
    await pickRuntime(user, "C")

    fireEvent.change(screen.getByLabelText("Time limit, s"), { target: { value: "20" } })
    fireEvent.change(screen.getByLabelText("Memory, MB"), { target: { value: "256" } })
    fireEvent.change(screen.getByLabelText("Sample input (stdin)"), { target: { value: "1 2" } })
    await user.click(screen.getByRole("radio", { name: /on the server/i }))
    await user.click(screen.getByRole("button", { name: "Add test" }))
    fireEvent.change(screen.getByLabelText("Input (stdin)"), { target: { value: "3 4" } })
    fireEvent.change(screen.getByLabelText("Expected output (stdout)"), { target: { value: "7" } })
    await user.click(screen.getByRole("switch", { name: "Hidden" }))

    const block = current()
    expect(block).toMatchObject({
      runtime: "c",
      time_limit_ms: 20_000,
      memory_mb: 256,
      stdin_sample: "1 2",
      grading: "isolated",
      validate_format: null,
      json_schema: null,
      web_files: null,
    })
    expect(block.tests).toHaveLength(1)
    expect(block.tests[0]).toMatchObject({ stdin: "3 4", expected_stdout: "7", hidden: true })
    expect(block.tests[0]?.id).toMatch(/^t-/)
  })

  it("shows the format and a schema with parse feedback for the validate runtime", async () => {
    const { user } = renderLms(<Editor />)
    await pickRuntime(user, "Config check")
    expect(current()).toMatchObject({ runtime: "validate", validate_format: "json", web_files: null })

    const schema = screen.getByLabelText("JSON Schema (optional)")
    fireEvent.change(schema, { target: { value: "{" } })
    expect(await screen.findByText(/Not valid JSON/)).toBeTruthy()
    fireEvent.change(schema, { target: { value: '{"type":"object"}' } })
    expect(current().json_schema).toEqual({ type: "object" })
  })
})
