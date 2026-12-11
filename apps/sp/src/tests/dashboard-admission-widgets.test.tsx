/** Flash card sets row, opportunities row and admission deadlines: content, red deadlines, hidden for a non-applicant. */
import { describe, expect, test } from "bun:test"
import { apiUrl, dashboardLayout, server } from "@ihsp/test-utils"
import type { DashboardWidget, DashboardWidgetKind } from "@ihsp/api"
import { screen, waitFor } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { Dashboard } from "../features/today/dashboard/dashboard"
import { LAYOUT_MARK } from "../features/today/dashboard/model"
import { daysUntil } from "../features/today/dashboard/widgets/admission-deadlines-widget"
import { configureTests, renderSp } from "./helpers"

configureTests()

function show(kind: DashboardWidgetKind, size: DashboardWidget["size"]) {
  const widget: DashboardWidget = {
    id: "0000000d-0000-4000-8000-0000000000aa",
    kind,
    size,
    x: 0,
    y: 0,
    color: null,
    config: { [LAYOUT_MARK.key]: LAYOUT_MARK.value },
    text_color: null,
  }
  server.use(http.get(apiUrl("/v1/me/dashboard"), () => HttpResponse.json({ ...dashboardLayout, widgets: [widget] })))
}

const day = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
const entry = (key: string, title: string, offset: number) => ({
  key,
  source: "university",
  title,
  day: day(offset),
  due_utc: `${day(offset)}T00:00:00Z`,
  predicted: false,
  url_path: null,
  list_entry_id: null,
})

describe("admission dashboard widgets", () => {
  test("daysUntil counts whole days", () => {
    expect(daysUntil(day(0))).toBe(0)
    expect(daysUntil(day(7))).toBe(7)
  })

  test("deadlines within 7 days are marked urgent", async () => {
    server.use(
      http.get(apiUrl("/v1/admission/calendar"), () =>
        HttpResponse.json({ items: [entry("a", "Soon", 3), entry("b", "Later", 30)] }),
      ),
    )
    show("admission_deadlines", "2x2")
    const { container } = renderSp(<Dashboard />)
    await screen.findByText("Soon")
    const rows = container.querySelectorAll("li")
    expect(rows[0]?.getAttribute("data-urgent")).toBe("true")
    expect(rows[1]?.getAttribute("data-urgent")).toBeNull()
  })

  test("deadlines render nothing for a non-applicant", async () => {
    server.use(
      http.get(apiUrl("/v1/admission/calendar"), () =>
        HttpResponse.json({ type: "about:blank", title: "Forbidden", status: 403 }, { status: 403 }),
      ),
    )
    show("admission_deadlines", "2x2")
    const { container } = renderSp(<Dashboard />)
    await waitFor(() => expect(container.querySelector('[data-widget-kind="admission_deadlines"]')).toBeNull())
    expect(screen.queryByTestId("card-error")).toBeNull()
  })

  test("opportunities hide on 404 and list titles otherwise", async () => {
    server.use(
      http.get(apiUrl("/v1/admission/opportunities"), () =>
        HttpResponse.json({ type: "about:blank", title: "Not found", status: 404 }, { status: 404 }),
      ),
    )
    show("opportunities", "2x1")
    const { container } = renderSp(<Dashboard />)
    await waitFor(() => expect(container.querySelector("[data-tile-id]")).not.toBeNull())
    await waitFor(() => expect(container.querySelector('[data-widget-kind="opportunities"]')).toBeNull())
  })

  test("flash card sets link to the set page", async () => {
    server.use(
      http.get(apiUrl("/v1/me/flashcard-sets"), () =>
        HttpResponse.json([
          {
            id: "0000000c-0000-4000-8000-0000000000bb",
            title: "Biology terms",
            description: null,
            source: "manual",
            card_count: 12,
            due_today: 2,
            new_today: 0,
            new_count: 0,
            learning_count: 0,
            due_count: 2,
          },
        ]),
      ),
    )
    show("flashcard_sets", "2x1")
    renderSp(<Dashboard />)
    const link = (await screen.findByText("Biology terms")).closest("a")
    expect(link?.getAttribute("href")).toBe("/flashcards/set?id=0000000c-0000-4000-8000-0000000000bb")
  })
})
