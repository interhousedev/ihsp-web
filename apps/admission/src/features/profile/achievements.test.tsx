import { apiUrl, server } from "@ihsp/test-utils"
import { screen } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { describe, expect, test } from "bun:test"
import { renderAdmissionApp } from "../../tests/helpers"
import { MyAchievements, StudentAchievements } from "./components/achievements-block"

const data = {
  courses: [
    { course_id: "c1", title: "Algebra", progress_pct: 45, completed: false, cover_url: null },
    { course_id: "c2", title: "Physics", progress_pct: 100, completed: true, cover_url: null },
  ],
  badges: [
    { id: "b1", title: "Quick start", image_url: null, awarded_at: "2026-01-02T00:00:00Z", course_title: "Algebra" },
  ],
  certificates: [{ id: "k1", title: "Olympiad diploma", source: "school", issued_at: "2026-02-01", url: null }],
  stats: { courses_enrolled: 2, courses_completed: 1, badges: 1, certificates: 1 },
}

describe("achievements block", () => {
  test("own view shows stats, course progress, badges and certificates", async () => {
    server.use(http.get(apiUrl("/v1/admission/me/achievements"), () => HttpResponse.json(data)))
    renderAdmissionApp(<MyAchievements />, { route: "/profile/" })
    expect(await screen.findAllByText("Algebra")).toHaveLength(2) // course row and the badge's course
    expect(screen.getByText("45%")).toBeInTheDocument()
    expect(screen.getByText("Quick start")).toBeInTheDocument()
    expect(screen.getByText("Olympiad diploma")).toBeInTheDocument()
    expect(screen.getByText("Courses completed")).toBeInTheDocument()
  })

  test("the counselor view reads the student's route and says so when empty", async () => {
    let asked = ""
    server.use(
      http.get(apiUrl("/v1/admission/students/:id/achievements"), ({ params }) => {
        asked = String(params.id)
        return HttpResponse.json({
          courses: [],
          badges: [],
          certificates: [],
          stats: { courses_enrolled: 0, courses_completed: 0, badges: 0, certificates: 0 },
        })
      }),
    )
    renderAdmissionApp(<StudentAchievements studentId="s9" />, { route: "/staff/students/view/?id=s9" })
    expect(await screen.findByText("No achievements yet.")).toBeInTheDocument()
    expect(asked).toBe("s9")
  })
})
