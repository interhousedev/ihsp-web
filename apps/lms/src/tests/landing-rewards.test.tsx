/** The course details list the badges with their requirements and the certificate levels. */
import { describe, expect, it } from "bun:test"
import { screen } from "@testing-library/react"
import { CourseAboutButton, LandingRewards } from "../features/landing/components/landing-rewards"
import { CourseCardView } from "../features/shared/components/course-card-view"
import { renderLms } from "./helpers"

describe("LandingRewards", () => {
  it("shows each badge with its requirement and each certificate level", async () => {
    renderLms(
      <LandingRewards
        landing={{
          badges: [{ id: "b1", title: "Starter", description: "", image_url: null, requirement: "Complete 3 lessons" }],
          certificate_tiers: [
            { key: "pass", label: "Pass", min_pct: null, require_optional: false },
            { key: "honours", label: "Honours", min_pct: 90, require_optional: false },
            { key: "extra", label: "Distinction", min_pct: 90, require_optional: true },
          ],
        }}
      />,
    )
    expect(await screen.findByText("Starter")).toBeTruthy()
    expect(screen.getByText("Complete 3 lessons")).toBeTruthy()
    expect(screen.getByText("Honours - from 90%")).toBeTruthy()
    expect(screen.getByText("Pass - for completing the course")).toBeTruthy()
    expect(screen.getByText("Distinction - from 90% + all optional sections")).toBeTruthy()
  })

  it("renders nothing without badges and levels", () => {
    renderLms(<LandingRewards landing={{ badges: [], certificate_tiers: [] }} />)
    expect(screen.queryByTestId("course-rewards")).toBeNull()
  })

  it("links the (i) button to the course details", async () => {
    renderLms(<CourseAboutButton courseId="c1" />)
    const link = await screen.findByRole("link", { name: "About the course" })
    expect(link.getAttribute("href")).toMatch(/^\/course\/c1\/info\/?$/)
  })
})

describe("course card (i) button", () => {
  it("sits beside the card link, not inside it", async () => {
    const course = {
      id: "c1",
      slug: "algebra",
      title: "Algebra",
      summary: null,
      description: "",
      cover_url: null,
      accent_color: null,
      locked: false,
      progress_pct: 40,
      steps_count: 10,
      visibility: "public",
    } as unknown as Parameters<typeof CourseCardView>[0]["course"]
    renderLms(<CourseCardView course={course} actions={<CourseAboutButton courseId="c1" />} />)
    const about = await screen.findByRole("link", { name: "About the course" })
    expect(about.tagName).toBe("A")
    expect(about.parentElement?.closest("a")).toBeNull()
  })
})
