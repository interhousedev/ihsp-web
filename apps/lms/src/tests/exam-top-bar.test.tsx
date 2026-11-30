import { describe, expect, it } from "bun:test"
import { screen } from "@testing-library/react"
import { ExamTopBar } from "../features/player/components/exam/top-bar"
import { renderLms } from "./helpers"

describe("exam top bar", () => {
  it("keeps the section name in the heading, on its own line on narrow screens", () => {
    renderLms(
      <ExamTopBar
        heading="Section 1, Module 2"
        name="Reading and Writing"
        directions=""
        remaining={600}
        warning={false}
        timerHidden={false}
        onToggleTimer={() => {}}
        fullscreen={false}
        onToggleFullscreen={() => {}}
        highlights={[]}
        onGoHighlight={() => {}}
        onRemoveHighlight={() => {}}
        onEditNote={() => {}}
        moreItems={[]}
      />,
    )
    const heading = screen.getByRole("heading", { level: 1 })
    expect(heading.textContent).toBe("Section 1, Module 2: Reading and Writing")
    expect(heading.className).not.toContain("line-clamp-1")
    const name = screen.getByText("Reading and Writing")
    expect(name.className).toContain("line-clamp-2")
    expect(name.className).toContain("md:inline")
  })
})
