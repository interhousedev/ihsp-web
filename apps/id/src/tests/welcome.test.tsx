/** The "welcome to the ecosystem" tour at `/welcome/`. */
import { describe, expect, test } from "bun:test"
import { setWelcomeTourCompleted, welcomeTourCompleteCalls } from "@ihsp/test-utils"
import { fireEvent, screen, waitFor } from "@testing-library/react"
import { WELCOME_TOUR_DONE_KEY, WelcomeTour } from "../features/welcome/components/welcome-tour"
import { allowSlowTests, clickButton, findButton, findHeading, LOGGED_IN, renderId } from "./helpers"

allowSlowTests()

const SLIDE_TITLES = [/your school day/, "Courses", "Library", "Flashcards and notebooks", "Assistant", "Telegram bot"]

describe("welcome tour", () => {
  test("Next walks every slide, dots and arrow keys jump, Finish marks it done", async () => {
    renderId(<WelcomeTour />, { route: "/welcome/", session: LOGGED_IN })

    await findHeading(SLIDE_TITLES[0])
    for (const title of SLIDE_TITLES.slice(1)) {
      await clickButton("Next")
      await findHeading(title)
    }
    expect(screen.queryByRole("button", { name: "Next", hidden: true })).toBeNull()

    fireEvent.click(screen.getByRole("tab", { name: "Library", hidden: true }))
    await findHeading("Library")
    fireEvent.keyDown(window, { key: "ArrowLeft" })
    await findHeading("Courses")
    fireEvent.keyDown(window, { key: "ArrowRight" })
    await findHeading("Library")

    fireEvent.click(screen.getByRole("tab", { name: "Telegram bot", hidden: true }))
    await clickButton("Finish")
    await findHeading("You're all set")
    await waitFor(() => expect(welcomeTourCompleteCalls()).toBe(1))
    expect(window.localStorage.getItem(WELCOME_TOUR_DONE_KEY)).not.toBeNull()
  })

  test("Skip marks the tour done", async () => {
    renderId(<WelcomeTour />, { route: "/welcome/", session: LOGGED_IN })

    await findHeading(SLIDE_TITLES[0])
    await clickButton("Skip")
    await findHeading("You're all set")
    await waitFor(() => expect(welcomeTourCompleteCalls()).toBe(1))
    expect(window.localStorage.getItem(WELCOME_TOUR_DONE_KEY)).not.toBeNull()
  })

  test("a completed tour shows the short view, and ?restart=1 shows the tour again", async () => {
    setWelcomeTourCompleted(true)
    const first = renderId(<WelcomeTour />, { route: "/welcome/", session: LOGGED_IN })
    await findHeading("You've already seen the tour")
    expect(await findButton("Watch the tour again")).toBeInTheDocument()
    first.unmount()

    renderId(<WelcomeTour />, { route: "/welcome/?restart=1", session: LOGGED_IN })
    await findHeading(SLIDE_TITLES[0])
  })

  test("an anonymous visitor sees the tour and Finish stays local", async () => {
    renderId(<WelcomeTour />, { route: "/welcome/" })

    await findHeading(SLIDE_TITLES[0])
    await clickButton("Skip")
    await findHeading("You're all set")
    expect(welcomeTourCompleteCalls()).toBe(0)
    expect(window.localStorage.getItem(WELCOME_TOUR_DONE_KEY)).not.toBeNull()
  })
})
