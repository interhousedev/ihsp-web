import { describe, expect, it, setDefaultTimeout, spyOn } from "bun:test"
import { apiUrl, courseCard, server, testRouter } from "@ihsp/test-utils"
import { screen, waitFor } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { toast } from "sonner"
import { CatalogPage } from "../features/catalog/components/catalog-page"
import { renderLms } from "./helpers"

setDefaultTimeout(60_000)

const base = { ...courseCard, enrolled: false, can_enrol: true, first_step_id: "step-1", progress_pct: null }

function cards(...items: object[]) {
  server.use(http.get(apiUrl("/v1/lms/courses"), () => HttpResponse.json(items)))
}

describe("catalog sign-up", () => {
  it("enrols and opens the first lesson", async () => {
    cards(base)
    let enrolled = false
    server.use(
      http.post(apiUrl(`/v1/lms/courses/${base.id}/enroll`), () => {
        enrolled = true
        return HttpResponse.json({ ...base, enrolled: true })
      }),
    )
    const { user } = renderLms(<CatalogPage />)
    await user.click(await screen.findByRole("button", { name: "Sign up for the course" }))
    await waitFor(() => expect(testRouter.push).toHaveBeenCalledWith(`/course/${base.slug}/step/step-1/`))
    expect(enrolled).toBe(true)
  })

  it("opens the course page when there are no lessons", async () => {
    cards({ ...base, first_step_id: null })
    server.use(http.post(apiUrl(`/v1/lms/courses/${base.id}/enroll`), () => HttpResponse.json(base)))
    const { user } = renderLms(<CatalogPage />)
    await user.click(await screen.findByRole("button", { name: "Sign up for the course" }))
    await waitFor(() => expect(testRouter.push).toHaveBeenCalledWith(`/course/${base.slug}/`))
  })

  it("shows progress and Open for an enrolled card, and a closed label otherwise", async () => {
    cards({ ...base, enrolled: true, can_enrol: false, progress_pct: 40 })
    renderLms(<CatalogPage />)
    expect(await screen.findByText("40%")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Open" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Sign up for the course" })).not.toBeInTheDocument()
  })

  it("labels a closed course and has no button", async () => {
    cards({ ...base, can_enrol: false })
    renderLms(<CatalogPage />)
    expect(await screen.findByText("Enrolment closed")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Sign up for the course" })).not.toBeInTheDocument()
  })

  it("does not navigate when the server says enrolment is closed", async () => {
    cards(base)
    testRouter.push.mockClear()
    const error = spyOn(toast, "error").mockImplementation(() => "")
    server.use(
      http.post(apiUrl(`/v1/lms/courses/${base.id}/enroll`), () =>
        HttpResponse.json(
          { type: "lms/enrolment_closed", title: "Closed", status: 403 },
          { status: 403, headers: { "content-type": "application/problem+json" } },
        ),
      ),
    )
    const { user } = renderLms(<CatalogPage />)
    await user.click(await screen.findByRole("button", { name: "Sign up for the course" }))
    await waitFor(() => expect(error).toHaveBeenCalledWith("Enrolment is closed for this course."))
    expect(testRouter.push).not.toHaveBeenCalled()
  })
})
