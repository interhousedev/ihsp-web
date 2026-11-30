import { describe, expect, it, setDefaultTimeout } from "bun:test"
import type { StepView } from "@ihsp/api"
import { stepViewTest } from "@ihsp/test-utils"
import { fireEvent, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { BlockPills, reachedBlock, swipeIntent } from "../features/skin/lesson/block-pills"
import { LanguageSwitch } from "../features/player/components/language-switch"
import { PlayfulStepPlayer } from "../features/skin/lesson/playful-step-player"
import { renderLms } from "./helpers"

setDefaultTimeout(60_000)

const text = (id: string, passed: boolean) => ({ id, type: "text" as const, html: `<p>${id}</p>`, passed })
const html = {
  id: "h1",
  type: "html" as const,
  title: "Maze",
  source: "embed" as const,
  package_id: "",
  entry: "index.html",
  embed_url: "https://scratch.mit.edu/projects/10015059/embed",
  open_url: "https://scratch.mit.edu/projects/10015059/editor/",
  frame_origin: "https://scratch.mit.edu",
  allowed_sources: [],
  height_px: 480,
  allow_fullscreen: false,
  graded: false,
  passed: true,
}

function lesson(blocks: StepView["blocks"]): StepView {
  return { ...stepViewTest, preview: true, blocks, blocks_total: blocks.length } as StepView
}

/** Renders the Playful player and records which pill a swipe would follow (the click is stopped before navigation). */
function renderPlayer(step: StepView, index: number) {
  const followed: string[] = []
  const stop = (event: MouseEvent) => {
    const pill = (event.target as Element).closest?.(".pl-pill")
    if (pill) {
      event.preventDefault()
      followed.push(pill.getAttribute("data-block") ?? "")
    }
  }
  document.addEventListener("click", stop, true)
  renderLms(
    <PlayfulStepPlayer
      step={step}
      index={index}
      courseId="c1"
      slug="s"
      next={null}
      hrefFor={(target) => `/course/c1/step/${target.stepId}/${target.block ?? ""}`}
      pathHref="/course/s"
    />,
  )
  return { followed, done: () => document.removeEventListener("click", stop, true) }
}

function swipe(target: Element, dx: number, dy = 0) {
  fireEvent.pointerDown(target, { pointerType: "touch", isPrimary: true, pointerId: 1, clientX: 200, clientY: 200 })
  fireEvent.pointerUp(target, {
    pointerType: "touch",
    isPrimary: true,
    pointerId: 1,
    clientX: 200 + dx,
    clientY: 200 + dy,
  })
}

describe("swipe threshold", () => {
  it("needs more than 60px, a dominant horizontal axis and a quick stroke", () => {
    expect(swipeIntent(-61, 0, 200)).toBe("next")
    expect(swipeIntent(61, 10, 200)).toBe("previous")
    expect(swipeIntent(-60, 0, 200)).toBeNull()
    expect(swipeIntent(-100, 50, 200)).toBeNull()
    expect(swipeIntent(-100, 0, 1000)).toBeNull()
  })
})

describe("block pills", () => {
  const blocks = [text("a", true), text("b", false), text("c", false)]

  it("reaches the passed blocks and the first open one, not beyond", () => {
    expect(reachedBlock(blocks, 0)).toBe(1)
    expect(reachedBlock([text("a", true), text("b", true), text("c", false)], 0)).toBe(2)
  })

  it("opens a reached pill on click and keeps locked pills disabled", async () => {
    const picked: number[] = []
    renderLms(<BlockPills blocks={blocks} current={0} onSelect={(index) => picked.push(index)} />)
    const pills = screen.getAllByRole("button")
    expect(pills[0]).toHaveAttribute("aria-current", "step")
    expect(pills[2]).toHaveAttribute("aria-disabled", "true")
    expect(pills[2]).toHaveAccessibleName("Part 3 of 3, locked")
    await userEvent.click(pills[1]!)
    await userEvent.click(pills[2]!)
    expect(picked).toEqual([1])
  })
})

describe("swipes in the Playful player", () => {
  it("moves to the next reached block and never past the reached one", () => {
    const { followed, done } = renderPlayer(lesson([text("a", true), text("b", true), text("c", false)]), 1)
    const body = screen.getByTestId("playful-lesson")
    swipe(body, -100)
    swipe(body, 30)
    swipe(body, 100)
    expect(followed).toEqual(["2", "0"])
    done()
  })

  it("ignores swipes while an HTML block is open", () => {
    const { followed, done } = renderPlayer(lesson([text("a", true), html, text("c", true)]), 1)
    swipe(screen.getByTestId("playful-lesson"), -100)
    expect(followed).toEqual([])
    done()
  })
})

describe("playful language switch", () => {
  it("shows the dropdown in the top bar and changes the language", async () => {
    const picked: (string | undefined)[] = []
    const { user } = renderLms(
      <PlayfulStepPlayer
        step={lesson([text("a", false)])}
        index={0}
        courseId="c1"
        slug="s"
        next={null}
        hrefFor={() => "/x"}
        pathHref="/course/s"
        languageSwitch={
          <LanguageSwitch languages={["en", "ru"]} source="en" value={undefined} onChange={(l) => picked.push(l)} />
        }
      />,
    )
    await user.click(screen.getByRole("button", { name: "Content language: English" }))
    await user.click(await screen.findByRole("menuitem", { name: /Русский/ }))
    expect(picked).toEqual(["ru"])
  })
})
