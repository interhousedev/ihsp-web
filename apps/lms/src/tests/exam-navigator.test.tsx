import { describe, expect, it, mock } from "bun:test"
import { fireEvent, screen } from "@testing-library/react"
import { ExamNavigator, ExamReviewPage } from "../features/player/components/exam/navigator"
import { renderLms } from "./helpers"

const questions = [
  { id: "a", n: 1, answered: true, marked: false },
  { id: "b", n: 2, answered: false, marked: true },
  { id: "c", n: 3, answered: false, marked: false },
]

describe("exam navigator", () => {
  it("renders box states and goes to a question", () => {
    const onGo = mock(() => {})
    renderLms(
      <ExamNavigator
        questions={questions}
        currentId="a"
        title="Module 1"
        onGo={onGo}
        onReview={() => {}}
        onClose={() => {}}
      />,
    )
    const first = screen.getByRole("button", { name: /^Question 1, answered$/ })
    expect(first.getAttribute("aria-current")).toBe("true")
    expect(first.getAttribute("data-answered")).toBe("true")
    expect(screen.getByRole("button", { name: /Question 2, unanswered, marked for review/ })).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: /Question 3, unanswered/ }))
    expect(onGo).toHaveBeenCalledWith("c")
  })

  it("closes on Escape and opens the review page", () => {
    const onClose = mock(() => {})
    const onReview = mock(() => {})
    renderLms(
      <ExamNavigator
        questions={questions}
        currentId="a"
        title="Module 1"
        onGo={() => {}}
        onReview={onReview}
        onClose={onClose}
      />,
    )
    fireEvent.keyDown(document, { key: "Escape" })
    expect(onClose).toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Go to Review Page" }))
    expect(onReview).toHaveBeenCalled()
  })
})

describe("exam review page", () => {
  it("counts unanswered and marked, goes and submits", () => {
    const onGo = mock(() => {})
    const onSubmit = mock(() => {})
    renderLms(<ExamReviewPage questions={questions} title="Module 1" onGo={onGo} onSubmit={onSubmit} />)
    expect(screen.getByText("Check your work")).toBeTruthy()
    expect(screen.getByRole("status").textContent).toContain("2 unanswered")
    expect(screen.getByRole("status").textContent).toContain("1 marked for review")
    fireEvent.click(screen.getByRole("button", { name: /Question 2/ }))
    expect(onGo).toHaveBeenCalledWith("b")
    fireEvent.click(screen.getByRole("button", { name: "Submit" }))
    expect(onSubmit).toHaveBeenCalled()
  })
})
