/** Own achievements: the profile section and the dashboard widget read GET /v1/sp/me/achievements. */
import { describe, expect, test } from "bun:test"
import { apiUrl, server } from "@ihsp/test-utils"
import type { DashboardWidget, StudentAchievementsResponse } from "@ihsp/api"
import { screen } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { AchievementsSection } from "../features/profile/components/achievements-section"
import { AchievementsWidget } from "../features/today/dashboard/widgets/achievements-widget"
import { configureTests, renderSp } from "./helpers"
import en from "../../messages/en.json"
import ru from "../../messages/ru.json"
import uz from "../../messages/uz.json"

configureTests()

const DATA: StudentAchievementsResponse = {
  courses: [
    { course_id: "c1", title: "Algebra Basics", progress_pct: 40, completed: false, cover_url: null },
    { course_id: "c2", title: "Physics Intro", progress_pct: 100, completed: true, cover_url: null },
  ],
  badges: [
    {
      id: "b1",
      title: "Fast Starter",
      image_url: "https://cdn.test/b1.png",
      awarded_at: "2026-12-01T10:00:00Z",
      course_title: "Physics Intro",
    },
  ],
  certificates: [
    {
      id: "x1",
      title: "Physics Intro certificate",
      source: "lms",
      issued_at: "2026-12-02",
      url: "https://cdn.test/x1.pdf",
    },
    { id: "x2", title: "IELTS", source: "school", issued_at: null, url: null },
  ],
  stats: { courses_enrolled: 2, courses_completed: 1, badges: 1, certificates: 2 },
}

function serve(body: StudentAchievementsResponse) {
  server.use(http.get(apiUrl("/v1/sp/me/achievements"), () => HttpResponse.json(body)))
}

const widget: DashboardWidget = {
  id: "0000000d-0000-4000-8000-000000000001",
  kind: "achievements",
  size: "2x2",
  x: 0,
  y: 0,
  color: null,
  config: {},
  text_color: null,
}

describe("AchievementsSection", () => {
  test("shows stats, course progress, badges and certificate links", async () => {
    serve(DATA)
    renderSp(<AchievementsSection />)
    expect(await screen.findByText("Algebra Basics")).toBeTruthy()
    expect(screen.getByText("40%")).toBeTruthy()
    expect(screen.getByAltText("Fast Starter")).toBeTruthy()
    const link = screen.getByRole("link", { name: /Physics Intro certificate/ })
    expect(link.getAttribute("href")).toBe("https://cdn.test/x1.pdf")
    expect(screen.getByText("IELTS")).toBeTruthy()
  })

  test("renders nothing useful-less: an empty state when there is nothing", async () => {
    serve({
      courses: [],
      badges: [],
      certificates: [],
      stats: { courses_enrolled: 0, courses_completed: 0, badges: 0, certificates: 0 },
    })
    renderSp(<AchievementsSection />)
    expect(await screen.findByText(en.profile.achievements.empty)).toBeTruthy()
  })
})

describe("AchievementsWidget", () => {
  test("shows the stats and the latest badge", async () => {
    serve(DATA)
    renderSp(<AchievementsWidget widget={widget} />)
    expect(await screen.findByAltText("Fast Starter")).toBeTruthy()
    expect(screen.getByText(en.profile.achievements.stats.courses_completed)).toBeTruthy()
  })
})

describe("messages", () => {
  test("uz, ru and en carry the same achievement keys", () => {
    const keys = (o: object) => Object.keys(o).sort()
    expect(keys(ru.profile.achievements)).toEqual(keys(en.profile.achievements))
    expect(keys(uz.profile.achievements)).toEqual(keys(en.profile.achievements))
    for (const m of [en, ru, uz]) expect(m.today.dashboard.kinds.achievements).toBeTruthy()
  })
})
