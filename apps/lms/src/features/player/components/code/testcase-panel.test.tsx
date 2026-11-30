import { describe, expect, it, mock } from "bun:test"
import { renderWithProviders } from "@ihsp/test-utils"
import { fireEvent, screen } from "@testing-library/react"
import en from "../../../../../messages/en.json"
import type { CaseResult, TestCase } from "./custom-cases"
import { TestcasePanel, type TestcaseTab } from "./testcase-panel"

const cases: TestCase[] = [
  { id: "t1", input: "1 2", expected: "3", custom: false },
  { id: "c1", input: "4 4", expected: null, custom: true },
]

function render(props: { results?: CaseResult[] | null; tab?: TestcaseTab; selected?: string | null } = {}) {
  const onAdd = mock(() => {})
  const onRemove = mock((_id: string) => {})
  const onSelect = mock((_id: string) => {})
  renderWithProviders(
    <TestcasePanel
      cases={cases}
      selected={props.selected ?? "t1"}
      onSelect={onSelect}
      onAdd={onAdd}
      onRemove={onRemove}
      onEdit={() => {}}
      results={props.results ?? null}
      tab={props.tab ?? "testcase"}
      onTab={() => {}}
    />,
    { messages: en },
  )
  return { onAdd, onRemove, onSelect }
}

describe("TestcasePanel", () => {
  it("shows a public case read-only with its expected output", () => {
    render()
    expect(screen.getByRole("tab", { name: "Case 1" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Case 2" })).toBeInTheDocument()
    const input = document.querySelector("[data-code-case-input]") as HTMLTextAreaElement
    expect(input.readOnly).toBe(true)
    expect(document.querySelector("[data-code-case-expected]")?.textContent).toBe("3")
    expect(screen.queryByRole("button", { name: /Delete testcase/ })).not.toBeInTheDocument()
  })

  it("adds a case with + and deletes a custom case", () => {
    const { onAdd, onRemove } = render({ selected: "c1" })
    fireEvent.click(screen.getByRole("button", { name: "Add a testcase" }))
    expect(onAdd).toHaveBeenCalledTimes(1)
    const input = document.querySelector("[data-code-case-input]") as HTMLTextAreaElement
    expect(input.readOnly).toBe(false)
    fireEvent.click(screen.getByRole("button", { name: /Delete testcase/ }))
    expect(onRemove).toHaveBeenCalledWith("c1")
  })

  it("renders expected vs actual for a failed public case", () => {
    render({
      tab: "result",
      selected: "t1",
      results: [
        { id: "t1", status: "failed", input: "1 2", expected: "3", actual: "4", error: "" },
        { id: "c1", status: "ran", input: "4 4", expected: null, actual: "8", error: "" },
      ],
    })
    const view = document.querySelector('[data-code-case-result="t1"]') as HTMLElement
    expect(view.dataset.status).toBe("failed")
    expect(view.querySelector("[data-code-case-actual]")?.textContent).toBe("4")
    expect(view.querySelector("[data-code-case-expected]")?.textContent).toBe("3")
    expect(screen.getByText("Failed")).toBeInTheDocument()
  })

  it("renders only the output of a custom case", () => {
    render({
      tab: "result",
      selected: "c1",
      results: [{ id: "c1", status: "ran", input: "4 4", expected: null, actual: "8", error: "" }],
    })
    const view = document.querySelector('[data-code-case-result="c1"]') as HTMLElement
    expect(view.querySelector("[data-code-case-actual]")?.textContent).toBe("8")
    expect(view.querySelector("[data-code-case-expected]")).toBeNull()
  })
})
