/** Groups directory: the name filter, the hidden student list and the student search. */
import { describe, expect, test } from "bun:test"
import { apiUrl, server, spGroupDetail } from "@ihsp/test-utils"
import { screen, waitFor, within } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { GroupPage } from "../features/groups/components/group-page"
import { GroupsPage } from "../features/groups/components/groups-page"
import { configureTests, renderSp, setValue } from "./helpers"

configureTests()

describe("groups directory", () => {
  test("the filter keeps the groups whose name matches", async () => {
    renderSp(<GroupsPage />)
    const list = await screen.findByRole("list", { name: "Groups" })
    expect(within(list).getAllByRole("listitem")).toHaveLength(2)

    setValue(screen.getByLabelText("Filter groups by name"), "10tn")

    await waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(1))
    expect(within(list).getByText("10TN1")).toBeInTheDocument()
  })

  test("a filter without a match says so", async () => {
    renderSp(<GroupsPage />)
    await screen.findByRole("list", { name: "Groups" })

    setValue(screen.getByLabelText("Filter groups by name"), "zzz")

    expect(await screen.findByText("No group matches this name")).toBeInTheDocument()
  })

  test("the student search links to the profile", async () => {
    server.use(
      http.get(apiUrl("/v1/sp/students/search"), () =>
        HttpResponse.json([{ user_id: "u1", full_name: "Aziza Karimova", group_name: "2TN2", photo_url: null }]),
      ),
    )
    renderSp(<GroupsPage />)

    setValue(screen.getByLabelText("Find a student"), "Azi")

    const link = await screen.findByRole("link", { name: /Aziza Karimova/ })
    expect(link.getAttribute("href")).toMatch(/^\/students\/view\/?\?id=u1$/)
  })

  test("the group page lists the students with profile links", async () => {
    renderSp(<GroupPage />, { route: `/groups/view/?id=${spGroupDetail.id}` })

    const list = await screen.findByRole("list", { name: "Students" })
    const href = within(list)
      .getByRole("link", { name: /Aziza Karimova/ })
      .getAttribute("href")
    expect(href).toMatch(/^\/students\/view\/?\?id=/)
  })

  test("a hidden list shows the curator's notice", async () => {
    server.use(http.get(apiUrl("/v1/sp/groups/:id"), () => HttpResponse.json({ ...spGroupDetail, students: null })))
    renderSp(<GroupPage />, { route: `/groups/view/?id=${spGroupDetail.id}` })

    expect(await screen.findByText("The curator has hidden the student list")).toBeInTheDocument()
    expect(screen.queryByRole("list", { name: "Students" })).not.toBeInTheDocument()
  })
})
